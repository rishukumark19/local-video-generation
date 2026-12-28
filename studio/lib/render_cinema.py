import base64
from concurrent.futures import ProcessPoolExecutor
import json
import mimetypes
import os
import subprocess
import sys
import tempfile
from playwright.sync_api import sync_playwright


def file_to_data_url(path):
    if not path or not os.path.exists(path):
        return ""
    mime, _ = mimetypes.guess_type(path)
    with open(path, "rb") as f:
        return f"data:{mime or 'image/jpeg'};base64,{base64.b64encode(f.read()).decode('ascii')}"


def run_qa_pass(template_path, init_cfg, width, height, scenes, xf):
    errors, warnings = [], []
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=["--disable-dev-shm-usage", "--no-sandbox"])
        page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
        page.goto(f"file://{os.path.abspath(template_path)}", wait_until="load")
        page.evaluate("cfg => window.__init(cfg)", init_cfg)
        page.evaluate("() => document.fonts ? document.fonts.ready : Promise.resolve()")
        cursor = 0.0
        for i, sc in enumerate(scenes):
            dur = max(2.0, float(sc.get("duration") or 4.0))
            for frac in (0.40, 0.72):
                t = cursor + dur * frac
                page.evaluate("t => window.__seek(t)", t)
                res = page.evaluate("() => window.__qaCheck ? window.__qaCheck() : {ok:true,errors:[],warnings:[]}")
                for e in res.get("errors", []):
                    msg = f"s{i}@{frac:.2f}: {e}"
                    if msg not in errors:
                        errors.append(msg)
                for w in res.get("warnings", []):
                    msg = f"s{i}@{frac:.2f}: {w}"
                    if msg not in warnings:
                        warnings.append(msg)
            cursor += dur - (xf if i < len(scenes) - 1 else 0.0)
        browser.close()
    return {"ok": len(errors) == 0, "errors": errors, "warnings": warnings}


def render_chunk(args):
    template_path, init_cfg, width, height, fps, f_start, f_end, chunk_path, capture, crf = args
    is_png = capture == "png"
    in_codec = "png" if is_png else "mjpeg"
    ff = subprocess.Popen(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-f", "image2pipe", "-vcodec", in_codec, "-framerate", str(fps), "-i", "-",
            "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", str(crf), "-pix_fmt", "yuv420p",
            chunk_path,
        ],
        stdin=subprocess.PIPE,
    )
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, args=["--disable-dev-shm-usage", "--no-sandbox"])
            page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
            page.goto(f"file://{os.path.abspath(template_path)}", wait_until="load")
            page.evaluate("cfg => window.__init(cfg)", init_cfg)
            page.evaluate("() => document.fonts ? document.fonts.ready : Promise.resolve()")
            for frame in range(f_start, f_end):
                page.evaluate("t => window.__seek(t)", frame / fps)
                if is_png:
                    ff.stdin.write(page.screenshot(type="png", animations="allow"))
                else:
                    ff.stdin.write(page.screenshot(type="jpeg", quality=96, animations="allow"))
            browser.close()
    finally:
        if ff.stdin:
            ff.stdin.close()
        if ff.wait() != 0:
            raise RuntimeError(f"FFmpeg chunk failed for frames {f_start}-{f_end}")
    return chunk_path


def main():
    payload = json.loads(sys.stdin.read())
    template_path = payload["templatePath"]
    width = int(payload["width"])
    height = int(payload["height"])
    fps = int(payload.get("fps", 30))
    scenes = payload["scenes"]
    out_video_only = payload.get("outPath", "")
    capture = payload.get("capture", "png" if width >= 720 else "jpeg")
    crf = int(payload.get("crf", 17 if width >= 720 else 20))
    do_qa = payload.get("qa", True) is not False
    qa_only = bool(payload.get("qaOnly", False))

    for sc in scenes:
        local_img = sc.pop("localImagePath", "")
        if local_img:
            sc["imageDataUrl"] = file_to_data_url(local_img)
        extra_paths = sc.pop("localExtraPaths", [])
        if extra_paths:
            sc["extraImages"] = [file_to_data_url(p) for p in extra_paths if p]

    init_cfg = {
        "scenes": scenes,
        "look": payload["look"],
        "width": width,
        "height": height,
        "mode": payload.get("mode", "none"),
        "showAiTag": bool(payload.get("showAiTag", True)),
        "particles": payload.get("particles", True) is not False,
        "fx": payload.get("fx") or None,
        "exactWords": payload.get("exactWords") or None,
    }

    xf = 0.48 if (len(scenes) > 1 and payload["look"].get("cuts") != "straight") else 0.0
    total_dur = sum(max(2.0, float(sc.get("duration") or 4.0)) for sc in scenes) - max(0, len(scenes) - 1) * xf
    total_frames = max(1, int(round(total_dur * fps)))

    qa_report = run_qa_pass(template_path, init_cfg, width, height, scenes, xf) if (do_qa or qa_only) else None
    if qa_only:
        print(json.dumps({"ok": qa_report["ok"], "duration": round(total_dur, 2), "frames": total_frames, "qa": qa_report}))
        return
    if payload.get("strictQa") and qa_report and not qa_report["ok"]:
        raise RuntimeError(f"Pre-flight QA failed: {qa_report['errors']}")

    max_w = max(1, min(4, (os.cpu_count() or 2) // 2))
    workers = max_w if total_frames >= 180 else 1

    if workers == 1:
        render_chunk((template_path, init_cfg, width, height, fps, 0, total_frames, out_video_only, capture, crf))
    else:
        with tempfile.TemporaryDirectory(prefix="cin-par-") as tmp:
            step = (total_frames + workers - 1) // workers
            tasks = []
            for wi in range(workers):
                fs = wi * step
                fe = min(total_frames, (wi + 1) * step)
                if fs < fe:
                    tasks.append((template_path, init_cfg, width, height, fps, fs, fe, os.path.join(tmp, f"c{wi}.mp4"), capture, crf))
            with ProcessPoolExecutor(max_workers=len(tasks)) as ex:
                chunk_paths = list(ex.map(render_chunk, tasks))
            list_file = os.path.join(tmp, "list.txt")
            with open(list_file, "w") as f:
                for cp in chunk_paths:
                    f.write(f"file '{cp}'\n")
            subprocess.check_call([
                "ffmpeg", "-y", "-loglevel", "error",
                "-f", "concat", "-safe", "0", "-i", list_file,
                "-c", "copy", out_video_only,
            ])

    print(json.dumps({
        "ok": True,
        "duration": round(total_dur, 2),
        "frames": total_frames,
        "workers": workers,
        "capture": capture,
        "crf": crf,
        "qa": qa_report,
    }))


if __name__ == "__main__":
    main()
