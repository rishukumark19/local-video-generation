# Agent Guide — Local Video Generation (Reel Studio)

To save tokens, **do not read all source files upfront**. Read in this exact order:
1. `graphify-out/GRAPH_REPORT.md` — clustered architecture map & key nodes (offline `graphify` Tree-sitter AST, ~1.5k tokens).
2. `docs/PROGRESS.md` — current masters, architecture overview, and recent status.
3. `docs/LEARNINGS.md` — locked product decisions and hard-won bug traps.
4. `docs/ROADMAP.md` — phased direction when adding new features.
5. Open only the specific module(s) you need via `graphify-out/graph.json` or `graphify explain "<symbol>"`.

## Hard Rules
- Keep 100% free & local (`₹0` AI video/image APIs).
- Keep only the 2 locked voices (`mona_male`, `train_female`) in `studio/lib/render_editorial_local.mjs`.
- Keep the calm daylight `v4` UI simple (`studio/public/`).
- Do not modify the 3 locked reference templates (`mona_13cut.html`, `shinkansen_13cut.html`, `cables_13cut.html`) unless explicitly asked; put new reusable scenes in `studio/lib/beats/`.
- Check quality bar in `studio/QUALITY_CHECKLIST.md` before declaring a render done.

## Session-End Loop (Definition of Done)
1. Run `cd studio && npm run verify` (add `-- --live` when server is running).
2. If you solved a non-obvious bug or locked a new design rule, add a 3–5 line entry to `docs/LEARNINGS.md`.
3. Run `cd studio && npm run graph` (also automated by `.git/hooks/pre-commit` after `bash scripts/install_hooks.sh`).
4. Commit code + `docs/` + `graphify-out/` together so future clones stay up to date.
