import base64
from concurrent.futures import ProcessPoolExecutor
import json
import mimetypes
import os
import subprocess
import sys
import tempfile
import time
from playwright.sync_api import sync_playwright


def file_to_data_url(path):
    if not path or not os.path.exists(path):
        return ""
    mime, _ = mimetypes.guess_type(path)
    with open(path, "rb") as f:
        return f"data:{mime or 'image/jpeg'};base64,{base64.b64encode(f.read()).decode('ascii')}"


def render_chunk(args):
    template_path, init_cfg, width, height, fps, f_start, f_end, chunk_path, crf = args
    ff = subprocess.Popen(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-f", "image2pipe", "-vcodec", "mjpeg", "-framerate", str(fps), "-i", "-",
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
            page.evaluate("async cfg => await window.__init(cfg)", init_cfg)
            page.evaluate("() => document.fonts ? document.fonts.ready : Promise.resolve()")
            for frame in range(f_start, f_end):
                page.evaluate("t => window.__seek(t)", frame / fps)
                ff.stdin.write(page.screenshot(type="jpeg", quality=95, animations="allow"))
            browser.close()
    finally:
        if ff.stdin:
            ff.stdin.close()
        if ff.wait() != 0:
            raise RuntimeError(f"FFmpeg chunk failed {f_start}-{f_end}")
    return chunk_path


def main():
    t0 = time.time()
    payload = json.loads(sys.stdin.read())
    template_path = payload["templatePath"]
    out_path = payload["outPath"]
    width = int(payload["width"])
    height = int(payload["height"])
    fps = int(payload["fps"])
    crf = int(payload.get("crf", 17))
    total_dur = float(payload["totalDur"])
    total_frames = max(1, int(round(total_dur * fps)))

    images = {k: file_to_data_url(p) for k, p in payload["imagePaths"].items() if p}
    init_cfg = {
        "width": width,
        "height": height,
        "beats": payload["beats"],
        "images": images,
        "words": payload["words"],
    }

    workers = max(1, min(4, (os.cpu_count() or 2) // 2))
    with tempfile.TemporaryDirectory(prefix="ed13-") as tmp:
        step = (total_frames + workers - 1) // workers
        tasks = []
        for wi in range(workers):
            fs = wi * step
            fe = min(total_frames, (wi + 1) * step)
            if fs < fe:
                tasks.append((template_path, init_cfg, width, height, fps, fs, fe, os.path.join(tmp, f"c{wi}.mp4"), crf))
        with ProcessPoolExecutor(max_workers=len(tasks)) as ex:
            chunks = list(ex.map(render_chunk, tasks))
        lf = os.path.join(tmp, "list.txt")
        with open(lf, "w") as f:
            for cp in chunks:
                f.write(f"file '{cp}'\n")
        subprocess.check_call([
            "ffmpeg", "-y", "-loglevel", "error",
            "-f", "concat", "-safe", "0", "-i", lf,
            "-c", "copy", out_path,
        ])

    print(json.dumps({"ok": True, "frames": total_frames, "workers": workers, "elapsedSec": round(time.time() - t0, 1)}))


if __name__ == "__main__":
    main()
