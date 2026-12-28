# Local Video Generation (Reel Studio) — Progress & Engineering Decisions

Concise handoff for future LLMs and developers. Read `graphify-out/GRAPH_REPORT.md` first for structural navigation before opening large source files.

## Goal & Locked Constraints
- **₹0 Local Pipeline:** Zero AI video APIs, zero AI image APIs. Uses real Wikimedia/NASA/Openverse PD/CC photos, pure Canvas2D vector rigs/diagrams, local Kokoro neural TTS, procedural `numpy` music/foley, and 4× parallel Playwright Chromium → FFmpeg `libx264` (`1080×1920`, `30 fps`).
- **Simple Daylight UI (`v4`):** Calm `#faf9f7` paper theme, 56px top bar (`Create / History / Settings`), single prompt box (`Auto / Tabloid / Blueprint / Documentary`, `Male / Female`, `30s/45s/60s`, `Generate`), live timer + 5-step progress card, inline result card with `Enhance & redo`, 3-column Samples strip. Avoid dark glow/dot-grid/pill clutter.
- **Only 2 Locked Voices** (`LOCKED_VOICES` in `studio/lib/render_editorial_local.mjs`):
  - `mona_male`: `am_michael:0.65+bm_fable:0.35`, `speed: 1.04`, `voDelay: 0.04`, `tailPad: 0.14` (Mona Lisa tight tempo).
  - `train_female`: `af_heart:0.55+am_adam:0.45`, `speed: 1.03`, `voDelay: 0.08`, `tailPad: 0.25` (Shinkansen steady tempo).

## Completed Flagship Masters (kept locally in `studio/outputs/`)
1. `mona_lisa_13cut_local0.mp4` (`41s`, `36 MB`, `mona_male`) — `mona_13cut.html` + Wikimedia PD photos + local mugshot cutout head. Red rings hit exact hooks on `emptywall.jpg`.
2. `shinkansen_13cut_local0.mp4` (`38s`, `11 MB`, `train_female`) — `shinkansen_13cut.html` + CC photos + vector kingfisher/500-series + piston/shockwave/CFD sims.
3. `cables_13cut_local0.mp4` (`45.6s`, `17.8 MB`, `mona_male`) — `cables_13cut.html` (re-rendered from `edge-tts` GuyNeural to locked `mona_male`; `-18.1 dB / -3.0 dB`, `0` silences ≥ `0.35s`).

## Key Architecture
- **Frontend:** `studio/public/{index.html, styles.css, app_simple.js}` (zero npm deps).
- **Backend:** `studio/server.mjs` (`GET /api/config`, `GET /api/samples`, `POST /api/generate`, `POST /api/enhance`, `GET /api/jobs/:id`, `POST /api/editorial/render`, `POST /api/ollama/ping`).
- **Editorial 13-cut engine:** `studio/lib/render_editorial_local.mjs` + `render_editorial_frames.py` + `{mona,shinkansen,cables}_13cut.html`. Uses verified PD/CC media in `studio/assets/editorial_media/` (`5.2 MB`, tracked in git).
- **Generic prompt engine:** `planner.mjs` (local heuristic or optional Ollama/Unsloth GGUF / OpenRouter) → `media.mjs` (free stock search) → `render.mjs` + `render_cinema.py` + `cinema_template.html` + `studio/lib/cinema/*`.
- **Self-analysis (`POST /api/enhance`):** Runs `ffprobe` + `volumedetect` + `silencedetect=n=-38dB:d=0.35` (+ optional Ollama/OpenRouter critique), re-renders at `CRF 15`, `0.03s/0.11s` pad, `-15 LUFS`, `+15%` foley, returns `beforeStats → afterStats`.
- **Reproducibility:** `./setup.sh` sets up `studio/.venv`, `requirements.txt`, Playwright Chromium, and downloads Kokoro `fp16` (`kokoro-v1.0.fp16.onnx` → `kokoro-v1.0.onnx`) + `voices-v1.0.bin`.

## Hard-Won Gotchas (do not repeat)
- **Never use FFmpeg `aevalsrc` or `amix+apad` for stems** — they hung >240s; always synthesize music/foley stems in Python `numpy`/`soundfile` (~0.1s).
- **Never pass JSON via `execFileAsync(..., { input })`** — Node ignores `input:`, hanging Python on stdin EOF. Write a `.spec.json` file or pipe `child.stdin.write()` + `end()`.
- **Capture mode:** Always use `capture: "jpeg"` (q95) in Playwright frame capture; PNG is 3–5× slower.
- **Audio pitch trap:** Dry+wet `rubberband` crossfade causes phase cancellation and drops F0. Keep single-pass Kokoro (`??` nudge added in `tts_kokoro.py` without changing captions; note `am_michael+bm_fable` still falls gently on `"space?"` — `139.5 → 89.2 Hz`).
- **CSS trap:** Keep `[hidden] { display: none !important; }` in `styles.css` so `.result-card { display: grid; }` doesn't override `hidden`.
- **No PIL/scipy/librosa in `.venv`:** Only `kokoro-onnx`, `onnxruntime`, `numpy`, `soundfile`, `playwright`, `edge-tts`.
- **Model filename:** Local `studio/assets/kokoro/kokoro-v1.0.onnx` holds the fp16 file (`setup.sh --fp32` downloads full 325 MB fp32).

## Cleanup Completed (before GitHub push)
- Removed scraped external `site/` directory (`18 MB`), unused UI/template files (`app.js`, `editorial.js`, `char_compare.html`), `__pycache__/`, `outputs/check/`, `outputs/cache/`, `outputs/audio/`, duplicate `outputs/*_media/` (already tracked in `studio/assets/editorial_media/`), and 25+ superseded test/prototype MP4s.
- Renamed root folder from `contentbot` to `local video generation`.

## All 6 Roadmap Phases Added
- **Phase 1 (Memory Loop):** `CLAUDE.md`, updated `AGENTS.md`, `docs/ROADMAP.md`, `docs/LEARNINGS.md`, `scripts/update_graph.sh`, `scripts/pre-commit`, `scripts/install_hooks.sh`.
- **Phase 2 (Quality Gate):** `scripts/verify_quality.mjs` (`cd studio && npm run verify`, optional `-- --live`).
- **Phase 3 (Beat Library v2 foundation):** `studio/lib/beats/beat_registry.mjs` (8 parameterized beat types + validator) & `studio/lib/beats/beat_library.html` (deterministic Canvas2D renderer).
- **Phase 4 (Visual QA in Enhance):** `freezedetect` (static spans ≥ 2s) + `signalstats` luminance (`YAVG`) added to `analyzeVideoFile()` in `studio/server.mjs`.
- **Phase 5 (Unsloth Spec):** `docs/UNSLOTH_PLANNER_SPEC.md`.
- **Phase 6 (Docker):** `Dockerfile` (includes `playwright install-deps chromium`) + `.dockerignore`.
