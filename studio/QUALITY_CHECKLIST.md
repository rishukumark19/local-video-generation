# Reel Studio — Locked Quality Bar

Every video produced by Reel Studio (preset editorial packs or prompt-generated reels) is measured against this checklist so quality stays consistent across machines and folders.

## 1. Visual & Motion Bar
- **Resolution & FPS:** `1080×1920` (9:16), `30 fps`, `yuv420p`, H.264 (`libx264`).
- **Encode Quality:** `CRF 17` for standard renders, `CRF 15` on **Enhance & redo** passes.
- **No static slideshows:** Every beat must have continuous layered motion (camera push/drift, parallax, physics/diagrams, particles, or kinetic counters).
- **100% free & local imagery:** Real Wikimedia / NASA / Openverse PD & CC photos + pure Canvas2D vector rigs/diagrams (`₹0` AI image/video API cost).

## 2. Locked Voices & Tempo (Only 2 Voices)
| ID | Option | Kokoro Blend | Speed | Lead / Tail Pad | Reference Video |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `mona_male` | **Male** | `am_michael:0.65+bm_fable:0.35` | `1.04` | `0.04s / 0.14s` | `mona_lisa_13cut_local0.mp4` |
| `train_female` | **Female** | `af_heart:0.55+am_adam:0.45` | `1.03` | `0.08s / 0.25s` | `shinkansen_13cut_local0.mp4` |

- Single `?` lines receive the neural `??` prosody nudge internally in `tts_kokoro.py` without changing on-screen captions.
- Edge-trimming removes dead leading/trailing silence before beat concatenation.

## 3. Audio Mastering Bar
- **Sample Rate:** `48 kHz` stereo AAC (`192 kbps`).
- **Target Loudness:** Mean `-18 ± 1 dB`, peak ≤ `-1.5 dBTP` / `-3.0 dB` (limiter ceiling `0.89`).
- **Dead Gaps:** Zero unintended silent gaps ≥ `0.35s` (`silencedetect=n=-38dB:d=0.35`).
- **Music & Foley:** Sidechain-ducked procedural `numpy` music bed + beat-synced foley stem.

## 4. Verification Commands (run on every new master)
```bash
# Duration, resolution, FPS, size
ffprobe -v error -show_entries stream=width,height,r_frame_rate,codec_name -show_entries format=duration,size -of default=nw=1 output.mp4

# Loudness & dead-silence audit
ffmpeg -i output.mp4 -af "volumedetect,silencedetect=n=-38dB:d=0.35" -f null - 2>&1 | grep -E "mean_volume|max_volume|silence_"

# Visual QA contact sheet (inspect frames for clipping, overlap, contrast)
ffmpeg -y -i output.mp4 -vf "fps=1/3,scale=360:-1,tile=4x3" qa_sheet.jpg
```

## 5. Self-Analysis ("Enhance & redo")
Clicking **Enhance & redo** on a finished video runs automated `ffprobe` + `volumedetect` + `silencedetect` diagnostics (plus optional Ollama/OpenRouter critique when configured), tightens cut padding (`0.03s / 0.11s`), raises H.264 quality to `CRF 15`, boosts foley presence and loudness balance (`-15 LUFS`), re-renders a v2 MP4, and prints before → after stats.
