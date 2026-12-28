import asyncio
import json
import os
import subprocess
import sys
import numpy as np
import soundfile as sf
import edge_tts

EN_FALLBACKS = [
    "en-US-GuyNeural",
    "en-US-ChristopherNeural",
    "en-GB-RyanNeural",
    "en-US-AriaNeural",
    "en-US-AvaMultilingualNeural",
]
HI_FALLBACKS = [
    "hi-IN-MadhurNeural",
    "hi-IN-SwaraNeural",
]


def trim_audio_and_shift(mp3_path, wav_path, words, thresh=0.008, pad_sec=0.045):
    subprocess.check_call([
        "ffmpeg", "-y", "-loglevel", "error", "-i", mp3_path,
        "-ar", "48000", "-ac", "1", wav_path,
    ])
    sig, sr = sf.read(wav_path, dtype="float32")
    idx = np.where(np.abs(sig) > thresh)[0]
    if len(idx) == 0:
        return wav_path, words
    pad = int(pad_sec * sr)
    s0 = max(0, int(idx[0]) - pad)
    s1 = min(len(sig), int(idx[-1]) + pad)
    lead_sec = s0 / float(sr)
    trimmed = sig[s0:s1]
    sf.write(wav_path, trimmed, sr)
    dur = len(trimmed) / float(sr)
    shifted = []
    for w in words:
        ns = max(0.0, round(w["start"] - lead_sec, 3))
        ne = max(ns + 0.04, min(dur, round(w["end"] - lead_sec, 3)))
        shifted.append({"text": w["text"], "start": ns, "end": ne})
    return wav_path, shifted


async def synth_one(item, out_dir, idx):
    text = str(item.get("text") or "").strip()
    primary_voice = str(item.get("voice") or "en-US-GuyNeural").strip()
    rate = str(item.get("rate") or "+0%").strip()
    if not text:
        return {"idx": idx, "path": None, "words": [], "ok": False}

    # Rotate across healthy free fallback voices if Microsoft throttles one (1006)
    pool = HI_FALLBACKS if primary_voice.startswith("hi-") else EN_FALLBACKS
    candidates = [primary_voice] + [v for v in pool if v != primary_voice][:3]

    out_path = os.path.join(out_dir, f"vo-{idx}.mp3")
    last_err = None
    for voice in candidates:
        try:
            comm = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary")
            words = []
            audio = bytearray()
            async for ch in comm.stream():
                if ch["type"] == "audio":
                    audio.extend(ch["data"])
                elif ch["type"] == "WordBoundary":
                    words.append({
                        "text": ch["text"],
                        "start": round(ch["offset"] / 1e7, 3),
                        "end": round((ch["offset"] + ch["duration"]) / 1e7, 3),
                    })
            if audio:
                with open(out_path, "wb") as f:
                    f.write(audio)
                if item.get("trim"):
                    wav_path = os.path.join(out_dir, f"vo-{idx}.wav")
                    wav_path, shifted = trim_audio_and_shift(out_path, wav_path, words)
                    try:
                        os.remove(out_path)
                    except OSError:
                        pass
                    return {"idx": idx, "path": wav_path, "words": shifted, "voiceUsed": voice, "ok": True}
                return {"idx": idx, "path": out_path, "words": words, "voiceUsed": voice, "ok": True}
        except Exception as e:
            last_err = e
            await asyncio.sleep(0.35)

    return {"idx": idx, "path": None, "words": [], "ok": False, "error": str(last_err)}


async def main():
    payload = json.loads(sys.stdin.read())
    items = payload.get("items") or []
    out_dir = payload["outDir"]
    os.makedirs(out_dir, exist_ok=True)
    results = []
    for i, it in enumerate(items):
        if i > 0:
            await asyncio.sleep(0.2)
        results.append(await synth_one(it, out_dir, i))
    print(json.dumps({"results": results}))


if __name__ == "__main__":
    asyncio.run(main())
