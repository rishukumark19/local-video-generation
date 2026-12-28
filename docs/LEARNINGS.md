# Learnings, Traps & Locked Decisions

Concise log of *why* things are built the way they are — facts that an AST graph (`graphify-out/`) cannot infer on its own. Append 3–5 lines whenever a new bug trap or user preference is discovered.

## Product & Taste Decisions
- **Zero-API standard (`₹0` local):** Never add paid AI video/image generation to default paths. Use verified Wikimedia / NASA / Openverse PD & CC photos + pure Canvas2D vector rigs/diagrams.
- **Simple daylight UI (`v4`):** User rejected dark glow / dot-grid / giant ALL-CAPS / pill-heavy UI (`v2`) and bloated 13-beat editors (`v3`). Keep `#faf9f7` paper aesthetic, 56px top bar, 1 prompt box, live progress card, inline result card, 3-column Samples strip.
- **High-energy continuous motion:** Static slideshows feel boring (`cables v1` rejected). Every beat needs layered continuous motion (camera push, marine snow/particles, gauges, physics, packet/ray motion).
- **Only 2 locked voices:**
  - `mona_male` (`am_michael:0.65+bm_fable:0.35`, `speed: 1.04`, `0.04s/0.14s` pad) — tight Mona Lisa tempo.
  - `train_female` (`af_heart:0.55+am_adam:0.45`, `speed: 1.03`, `0.08s/0.25s` pad) — steady Shinkansen tempo.
- **Honest prosody trade-off:** Kokoro `am_michael+bm_fable` still falls gently on short questions (`"space?"`: `139.5 → 89.2 Hz`) even with the internal `??` nudge in `tts_kokoro.py`. Never claim rising intonation without measuring F0.

## Technical Traps (Never Repeat)
- **FFmpeg `aevalsrc` / `amix+apad` hangs:** Multi-track audio filters stalled >240s. Always generate music/foley stems in Python `numpy`/`soundfile` (~0.1s).
- **`execFileAsync(..., { input })` trap:** Node ignores `input:`, hanging Python on stdin EOF. Write a `.spec.json` file or pipe `child.stdin.write()` + `child.stdin.end()`.
- **Playwright PNG capture is 3–5× slower:** Always use `capture: "jpeg"` (quality `95`) in `render_editorial_frames.py` and `render_cinema.py`.
- **`rubberband` dry+wet crossfade:** Linearly blending dry + pitch-shifted wet voice causes phase cancellation and drops F0. Keep single-pass Kokoro synthesis.
- **CSS `[hidden]` overridden by grid/flex:** Keep `[hidden] { display: none !important; }` at the top of `studio/public/styles.css`.
- **Kokoro filename:** Local `studio/assets/kokoro/kokoro-v1.0.onnx` stores the `fp16` model (`setup.sh --fp32` pulls full 325 MB fp32). Both release URLs verified HTTP 200 on `thewh1teagle/kokoro-onnx` tag `model-files-v1.0`.
- **Venv packages:** `studio/.venv` has `kokoro-onnx`, `onnxruntime`, `numpy`, `soundfile`, `playwright`, `edge-tts` (no `PIL`, `scipy`, `librosa`, `parselmouth`).
- **Renaming repo folder breaks venv CLI shims:** Text shebangs inside `studio/.venv/bin/*` and `pyvenv.cfg` store absolute paths; run `./setup.sh` after moving or patch those paths.

## Entry Template
```markdown
### YYYY-MM-DD — Short Title
- **Problem:** ...
- **Root cause:** ...
- **Rule going forward:** ...
```
