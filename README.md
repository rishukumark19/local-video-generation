# Reel Studio (₹0 Local Video Studio)

Turn a plain prompt into a narrated, animated **1080×1920 @ 30 fps** vertical reel with synced captions, procedural music, and beat-synced sound effects — **100% free and local (`₹0` video APIs, `₹0` image APIs)**.

Zero npm dependencies. Powered by Node.js, Playwright Chromium (4× parallel Canvas2D frame capture), FFmpeg (`libx264`), local Kokoro neural TTS, and verified Public Domain / Creative Commons photos.

---

## Quick Start (fresh clone on any folder or machine)

**Prerequisites:** `node` (18+), `python3` (3.10+), `ffmpeg`, `ffprobe`, `curl`.

```bash
git clone https://github.com/rishukumark19/local-video-generation.git
cd local-video-generation
chmod +x setup.sh
./setup.sh          # creates studio/.venv, installs deps + Chromium + Kokoro fp16 (~205 MB)
# Optional full fp32 voice model (~353 MB): ./setup.sh --fp32

cd studio
npm start           # opens http://127.0.0.1:4173
```

**Starting a new AI coding chat in this repo?** Just say:
> `Read AGENTS.md first.`

(That loads the compact `graphify-out/GRAPH_REPORT.md` map + `docs/PROGRESS.md` + `docs/LEARNINGS.md` without wasting tokens reading all source files.)

### Does cloning to another folder produce the exact same quality?
**Yes**, with one automatic one-time step (`./setup.sh`):
- **Committed in Git:** All HTML/Canvas2D animation engines, server/UI code, fonts (`studio/assets/fonts/*.ttf`), voice recipes, and the 13 verified PD/CC starter photos + 3 poster thumbnails (`studio/assets/editorial_media/`, ~5.2 MB).
- **Downloaded once by `./setup.sh`:** Python venv (`studio/.venv`), Playwright Chromium, and Kokoro model weights (`studio/assets/kokoro/kokoro-v1.0.onnx` + `voices-v1.0.bin` from `thewh1teagle/kokoro-onnx` release `model-files-v1.0`).
- **Gitignored (regenerated locally):** Rendered MP4s (`studio/outputs/`), `.env.local` keys, and scratch files.

---

## Locked Voices (Only 2)

Every reel uses one of two locked local Kokoro voices, selectable directly in the prompt bar:

| Toggle | ID | Kokoro Voice Blend | Speed | Lead / Tail Pad | Reference Master |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Male** | `mona_male` | `am_michael:0.65+bm_fable:0.35` | `1.04` | `0.04s / 0.14s` | Mona Lisa Heist (tight tempo) |
| **Female** | `train_female` | `af_heart:0.55+am_adam:0.45` | `1.03` | `0.08s / 0.25s` | Shinkansen × Kingfisher (steady tempo) |

Single-question lines (`?`) automatically get a `??` neural intonation nudge inside `studio/lib/tts_kokoro.py` without modifying on-screen captions.

---

## Enhance & Redo (Self-Analysis Pass)

After any video finishes, click **Enhance & redo** on the result card:
1. Audits the rendered MP4 with `ffprobe` + FFmpeg `volumedetect` + `silencedetect=n=-38dB:d=0.35` (and optionally asks your connected Ollama / OpenRouter model for 2 critique bullets).
2. Re-renders a sharper v2 MP4 with tighter cut padding (`0.03s` lead / `0.11s` tail), upgraded `CRF 15` H.264 encode, punchier `-15 LUFS` speech balance + foley (`+15%`), and motion polish.
3. Displays before → after metrics (gaps, loudness dB, bitrate Mbps) and the exact list of applied improvements.

---

## Optional Local AI Script Writing (Ollama / Unsloth GGUF)
Open **Settings** in the UI to point Reel Studio at a local Ollama instance (including fine-tuned Unsloth GGUF models) or add an optional OpenRouter key for custom non-preset scripts. Nothing is required to render locally.

## Quality Bar, Memory Graph & Roadmap
- **Agent / Low-Token Memory:** Future LLMs read [`AGENTS.md`](AGENTS.md) → [`graphify-out/GRAPH_REPORT.md`](graphify-out/GRAPH_REPORT.md) → [`docs/PROGRESS.md`](docs/PROGRESS.md) → [`docs/LEARNINGS.md`](docs/LEARNINGS.md) before opening source files.
- **Roadmap & Specs:** [`docs/ROADMAP.md`](docs/ROADMAP.md) and [`docs/UNSLOTH_PLANNER_SPEC.md`](docs/UNSLOTH_PLANNER_SPEC.md).
- **Composable Beat Library v2 (foundation):** `studio/lib/beats/beat_registry.mjs` + `studio/lib/beats/beat_library.html`.
- **Quality Bar:** [`studio/QUALITY_CHECKLIST.md`](studio/QUALITY_CHECKLIST.md).
- **Verify & Refresh Graph:**
  ```bash
  cd studio
  npm run verify          # syntax, fonts, 2 locked voices, beat schema, master MP4 QA
  npm run verify -- --live # also checks http://127.0.0.1:4173/api/config & /api/samples
  npm run graph           # refreshes graphify-out/ offline (0 LLM tokens)
  ```
- **Auto-refresh Graph on Commit:** `bash scripts/install_hooks.sh` (installs `.git/hooks/pre-commit`).
- **Docker (Phase 6):**
  ```bash
  docker build -t reel-studio .
  docker run --rm -p 4173:4173 reel-studio
  ```

## Repository & Git Workflow
- **Remote:** `https://github.com/rishukumark19/local-video-generation.git` (`main`)
- Committing code or docs automatically refreshes `graphify-out/` once you run `bash scripts/install_hooks.sh`.
- `studio/.env.local`, `studio/.venv/`, `studio/assets/kokoro/`, `graphify-out/cache/`, and `studio/outputs/*.mp4` are ignored by `.gitignore`.
