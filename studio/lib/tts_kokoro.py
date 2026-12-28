import json
import os
import re
import subprocess
import sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro


def trim_edges(samples, sr, thresh=0.004):
    if len(samples) == 0:
        return samples
    abs_s = np.abs(samples)
    idx = np.where(abs_s > thresh)[0]
    if len(idx) == 0:
        return samples
    pad = int(0.06 * sr)  # generous natural tail/lead breath
    start = max(0, int(idx[0]) - pad)
    end = min(len(samples), int(idx[-1]) + pad)
    return samples[start:end]


def resolve_voice(kokoro, voice_spec):
    # Supports single voice ("am_michael") OR warm blend ("am_michael:0.65+bm_fable:0.35")
    if "+" in voice_spec:
        vec = None
        total = 0.0
        for part in voice_spec.split("+"):
            if ":" in part:
                name, wt_s = part.split(":", 1)
                wt = float(wt_s)
            else:
                name, wt = part, 1.0
            style = np.asarray(kokoro.get_voice_style(name.strip()), dtype=np.float32)
            vec = style * wt if vec is None else vec + style * wt
            total += wt
        return vec / (total or 1.0)
    return voice_spec.strip()


def normalize_text_for_rhythm(text):
    # Convert visual dashes / double spaces cleanly so Kokoro reads natural connected pauses
    t = str(text or "").strip()
    t = t.replace(" — ", "... ").replace("—", ", ")
    t = re.sub(r"\s+", " ", t)
    # Give single '?' questions slightly brighter neural question lift without changing caption text
    if t.endswith("?") and not t.endswith("??"):
        t = t + "?"
    return t


def split_word_timings_energy(samples, sr, text, start_offset=0.0):
    words = text.split()
    if not words:
        return []
    total_dur = len(samples) / float(sr)
    # Build simple RMS envelope in 20ms hops to anchor speech start/end tightly (skips leading/trailing silence)
    hop = max(1, int(0.02 * sr))
    n_hops = max(1, len(samples) // hop)
    rms = np.array([np.sqrt(np.mean(samples[i * hop:(i + 1) * hop] ** 2)) for i in range(n_hops)])
    thresh = max(0.006, float(np.max(rms)) * 0.06) if len(rms) else 0.006
    active = np.where(rms > thresh)[0]
    if len(active) >= 2:
        speech_start = active[0] * 0.02
        speech_end = min(total_dur, (active[-1] + 1) * 0.02)
    else:
        speech_start, speech_end = 0.05, max(0.1, total_dur - 0.05)

    span = max(0.15, speech_end - speech_start)
    weights = []
    for w in words:
        clean = re.sub(r"[^a-zA-Z0-9]", "", w)
        # Punctuation adds slight natural pause weight right after that word
        pause_wt = 1.6 if re.search(r"[.!?]$", w) else (1.0 if re.search(r"[,;:\-]$", w) else 0.0)
        weights.append(max(1.2, len(clean) * 0.75) + pause_wt)
    total_w = sum(weights) or 1.0

    cur = start_offset + speech_start
    out = []
    for w, wt in zip(words, weights):
        wd = span * (wt / total_w)
        out.append({"text": w, "start": round(cur, 3), "end": round(cur + wd, 3)})
        cur += wd
    return out


def main():
    payload = json.loads(sys.stdin.read())
    model_path = payload["modelPath"]
    voices_path = payload["voicesPath"]
    out_dir = payload["outDir"]
    scenes = payload.get("scenes") or []
    os.makedirs(out_dir, exist_ok=True)

    kokoro = Kokoro(model_path, voices_path)
    results = []

    for si, sc in enumerate(scenes):
        voice_spec = str(sc.get("voice") or "am_michael:0.65+bm_fable:0.35")
        first_name = voice_spec.split("+")[0].split(":")[0].strip()
        lang = str(sc.get("lang") or ("en-gb" if first_name.startswith("b") else "en-us"))
        speed = max(0.85, min(1.15, float(sc.get("speed") or 0.96)))

        # Synthesize the FULL scene text in ONE continuous neural pass — no mid-sentence chopping, no asetrate pitch warping!
        raw_text = str(sc.get("text") or "").strip()
        if not raw_text and sc.get("clauses"):
            raw_text = " ".join(str(c.get("text") or "").strip() for c in sc["clauses"]).strip()

        clean_text = normalize_text_for_rhythm(raw_text)
        if not clean_text:
            results.append({"idx": si, "path": None, "words": [], "ok": False, "duration": 0.0})
            continue

        voice_arg = resolve_voice(kokoro, voice_spec)
        samples, sr = kokoro.create(clean_text, voice=voice_arg, speed=speed, lang=lang)
        samples = trim_edges(np.asarray(samples, dtype=np.float32), sr)

        raw_wav = os.path.join(out_dir, f"ko-{si}-raw.wav")
        final_wav = os.path.join(out_dir, f"ko-{si}.wav")
        sf.write(raw_wav, samples, sr)

        # Gentle, transparent mastering chain only (no harsh EQ, no pumping compression, no pitch shift)
        subprocess.check_call([
            "ffmpeg", "-y", "-loglevel", "error", "-i", raw_wav,
            "-af", "highpass=f=65,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000",
            final_wav,
        ])
        if os.path.exists(raw_wav):
            os.remove(raw_wav)

        words = split_word_timings_energy(samples, sr, raw_text, start_offset=0.0)
        dur = len(samples) / float(sr)
        results.append({
            "idx": si,
            "path": final_wav,
            "words": words,
            "voiceUsed": voice_spec,
            "duration": round(dur, 3),
            "ok": True,
        })

    print(json.dumps({"results": results}))


if __name__ == "__main__":
    main()
