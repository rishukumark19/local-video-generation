# Graph Report - local video generation  (2026-12-29)

## Corpus Check
- 43 files · ~77,813 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: .ttf 6, (none) 5)

## Summary
- 339 nodes · 641 edges · 22 communities (15 shown, 7 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 36 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `97158fc9`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- server.mjs
- render.mjs
- render_cinema.py
- media.mjs
- app_simple.js
- Local Video Generation (Reel Studio) — Progress & Engineering Decisions
- render_editorial_local.mjs
- utils.js
- Reverse-Engineering Report: `contentbot.tech`
- scenes_editorial.js
- prosody.mjs
- Unsloth Local Planner Spec (Phase 5)
- scenes_motion_pro.js
- package.json
- scenes_heist_pro.js
- install_hooks.sh
- setup.sh
- update_graph.sh

## God Nodes (most connected - your core abstractions)
1. `renderReelMp4()` - 31 edges
2. `server` - 25 edges
3. `runEnhanceJob()` - 16 edges
4. `runGenerateJob()` - 13 edges
5. `searchStockMedia()` - 11 edges
6. `renderEditorialLocal()` - 10 edges
7. `main()` - 10 edges
8. `hasKokoroTts()` - 9 edges
9. `synthesizeKokoroScenes()` - 9 edges
10. `httpGetJson()` - 9 edges

## Surprising Connections (you probably didn't know these)
- `All 6 Roadmap Phases Added` --references--> `analyzeVideoFile()`  [INFERRED]
  docs/PROGRESS.md → studio/server.mjs
- `Training Workflow (GPU Machine / Colab Free Tier)` --references--> `validateStoryboard()`  [INFERRED]
  docs/UNSLOTH_PLANNER_SPEC.md → studio/lib/beats/beat_registry.mjs
- `Roadmap — Local Video Generation (Reel Studio)` --references--> `analyzeVideoFile()`  [INFERRED]
  docs/ROADMAP.md → studio/server.mjs
- `server` --calls--> `hasEdgeTts()`  [EXTRACTED]
  studio/server.mjs → studio/lib/audio.mjs
- `renderReelMp4()` --calls--> `hasKokoroTts()`  [EXTRACTED]
  studio/lib/render.mjs → studio/lib/audio.mjs

## Import Cycles
- None detected.

## Communities (22 total, 7 thin omitted)

### Community 0 - "server.mjs"
Cohesion: 0.07
Nodes (51): defaultKokoroVoice(), hasKokoroTts(), CAPTION_STYLES, EDGE_VOICES, FONTS, FORMATS, GRADES, hexToRgb() (+43 more)

### Community 1 - "render.mjs"
Cohesion: 0.10
Nodes (43): defaultVoiceForLanguage(), __dirname, execFileAsync, generateMusicBed(), generatePopSfx(), generateSlapSfx(), generateTickBurstSfx(), generateWhooshSfx() (+35 more)

### Community 2 - "render_cinema.py"
Cohesion: 0.16
Nodes (15): file_to_data_url(), main(), render_chunk(), run_qa_pass(), file_to_data_url(), main(), render_chunk(), main() (+7 more)

### Community 3 - "media.mjs"
Cohesion: 0.23
Nodes (13): assertSafePublicUrl(), downloadToCache(), httpGetBuffer(), httpGetJson(), isPrivateIp(), searchCache, searchNasa(), searchOpenverse() (+5 more)

### Community 4 - "app_simple.js"
Cohesion: 0.26
Nodes (15): fmtTime(), handleEnhance(), handleGenerate(), loadConfig(), loadHistory(), loadSamples(), openLightbox(), pollJob() (+7 more)

### Community 5 - "Local Video Generation (Reel Studio) — Progress & Engineering Decisions"
Cohesion: 0.05
Nodes (34): Agent Guide — Local Video Generation (Reel Studio), Hard Rules, Session-End Loop (Definition of Done), Claude / Coding Agent Pointer, Entry Template, Learnings, Traps & Locked Decisions, Product & Taste Decisions, Technical Traps (Never Repeat) (+26 more)

### Community 6 - "render_editorial_local.mjs"
Cohesion: 0.08
Nodes (24): __dirname, jsFiles, LIVE, masters, presentMasters, requiredPaths, ROOT, STUDIO (+16 more)

### Community 7 - "utils.js"
Cohesion: 0.18
Nodes (3): buildMascotHtml(), buildSceneMarkup(), parseChartItem()

### Community 8 - "Reverse-Engineering Report: `contentbot.tech`"
Cohesion: 0.20
Nodes (9): Caveats / Unverified Internals, Compare to Their Selling Price (INR Packs, +18% GST), Files Extracted in This Workspace, Full Subprocessor Stack (from Privacy Policy `o7` & `ex`), Reusable Motion-Graphics / Shot Engine, Reverse-Engineering Report: `contentbot.tech`, Sample Video Metadata (`site/videos/*.mp4`), The Short Answer: How It Costs ~₹15/Reel (+1 more)

### Community 9 - "scenes_editorial.js"
Cohesion: 0.36
Nodes (7): animateMaskedWords(), buildEditorialScene(), buildEdWords(), drawPaperOrbits(), drawWarmDust(), ensureFilters(), updateEditorialScene()

### Community 10 - "prosody.mjs"
Cohesion: 0.29
Nodes (6): analyzeSpeechFlow(), CONTRAST_WORDS, isNumericToken(), PAUSE_MS, POWER_WORDS, STOP_WORDS

### Community 11 - "Unsloth Local Planner Spec (Phase 5)"
Cohesion: 0.25
Nodes (6): Target JSON Output Schema, Training Workflow (GPU Machine / Colab Free Tier), Unsloth Local Planner Spec (Phase 5), BEAT_TYPES, THEME_PRESETS, validateStoryboard()

### Community 14 - "scenes_motion_pro.js"
Cohesion: 0.48
Nodes (6): buildProScene(), buildProWords(), drawObsidianBackdrop(), drawShadedPlanet(), drawSunBloom(), updateProScene()

### Community 15 - "package.json"
Cohesion: 0.22
Nodes (8): name, private, scripts, graph, start, verify, type, version

### Community 16 - "scenes_heist_pro.js"
Cohesion: 0.60
Nodes (4): buildHeistScene(), buildHpWords(), drawEmeraldSlate(), updateHeistScene()

## Knowledge Gaps
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `analyzeVideoFile()` connect `Local Video Generation (Reel Studio) — Progress & Engineering Decisions` to `server.mjs`?**
  _High betweenness centrality (0.136) - this node is a cross-community bridge._
- **Should `server.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.07205387205387205 - nodes in this community are weakly interconnected._
- **Should `render.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.10048309178743961 - nodes in this community are weakly interconnected._
- **Should `Local Video Generation (Reel Studio) — Progress & Engineering Decisions` be split into smaller, more focused modules?**
  _Cohesion score 0.05 - nodes in this community are weakly interconnected._
- **Should `render_editorial_local.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.0761904761904762 - nodes in this community are weakly interconnected._