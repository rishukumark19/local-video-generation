# Roadmap — Local Video Generation (Reel Studio)

Architecture north star: **type any prompt → consistently hit Mona Lisa / Shinkansen / Undersea Cables quality at ₹0 local**, while keeping token cost near zero across every future session and machine.

| Phase | Goal | Status | Key Files |
| :--- | :--- | :--- | :--- |
| **Phase 1 — Memory Loop** | Low-token LLM continuity across clones | **Ready** | `AGENTS.md`, `CLAUDE.md`, `docs/PROGRESS.md`, `docs/LEARNINGS.md`, `scripts/update_graph.sh`, `scripts/pre-commit`, `scripts/install_hooks.sh`, `graphify-out/` |
| **Phase 2 — Golden Regression Gate** | Prevent quality drift (voices, audio, syntax) | **Ready** | `scripts/verify_quality.mjs` (`cd studio && npm run verify`) |
| **Phase 3 — Composable Beat Library (v2)** | Bridge bespoke 13-cut quality to *any* prompt | **Foundation added** | `studio/lib/beats/beat_registry.mjs`, `studio/lib/beats/beat_library.html` (extract remaining Canvas2D sims over time) |
| **Phase 4 — Visual Self-Critique** | Upgrade `Enhance & redo` beyond audio/CRF | **Foundation added** | `studio/server.mjs` (`freezedetect` + `signalstats` luma check inside `analyzeVideoFile()`; next: per-beat text-overflow/contrast check) |
| **Phase 5 — Fine-Tuned Local Planner** | Hook-matched JSON beat scripts offline | **Spec ready** | `docs/UNSLOTH_PLANNER_SPEC.md` (train small Unsloth GGUF → run in Ollama) |
| **Phase 6 — Distribution / Reuse** | One-pull reproducible runtime | **Dockerfile ready** | `Dockerfile`, `.dockerignore` (next: optional CI build check) |

## Next Practical Milestones
1. **Wire `beat_registry.mjs` + `beat_library.html` into `planner.mjs` & `server.mjs`** so arbitrary prompts select parameterized beats (`photo_stamp`, `stat_bars`, `depth_gauge`, `atlas_routes`, `cutaway_layers`, `split_compare`, `shockwave_sim`, `map_finale`) directly.
2. **Grow the Beat Library organically:** Every time a new topic needs a custom animation (e.g., *Roman aqueducts* or *Wi-Fi waves*), add 1–2 reusable beats to `studio/lib/beats/` instead of creating another one-off HTML file.
3. **Train a small Unsloth planner GGUF** once 25–50 verified beat-JSON storyboards exist (see `docs/UNSLOTH_PLANNER_SPEC.md`).
4. **Upgrade visual QA** to sample 1 frame per beat and auto-flag low contrast or repeated adjacent beat types before returning the finished MP4.

## Definition of Done (Every Task)
1. Changes pass `cd studio && npm run verify` (and live UI/audio QA when rendering or UI changed).
2. Any new bug trap, taste call, or architecture rule gets a 3–5 line entry in `docs/LEARNINGS.md`.
3. `cd studio && npm run graph` runs (automatic via `.git/hooks/pre-commit` after running `bash scripts/install_hooks.sh`).
4. Commit code + `docs/` + `graphify-out/` together so the next clone starts fully updated.
