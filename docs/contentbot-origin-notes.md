# Reverse-Engineering Report: `contentbot.tech`

Analyzed from **publicly served frontend bundles**, **embedded legal/privacy disclosures**, **sample MP4 container metadata**, **frame-by-frame inspection**, and **published API pricing** (no auth bypassed, no restricted endpoints probed).

- **Owner / Entity (from Terms/Contact in bundle):** `ithinktechnologies (Jay Prakash Pathak)`, Mangalam City, Gamaharia, Jamshedpur 832108, India (`hello@contentbot.tech`)
- **Last updated date in bundle:** `27 December 2026`
- **Hosting / CDN:** Amazon S3 + CloudFront (Mumbai `ap-south-1` data residency stated in Privacy Policy; CloudFront POP `BLR50-P2`)
- **Frontend:** Vite + React SPA + React Router + GSAP (`ScrollTrigger`), Mixpanel (EU), Google Analytics (`G-2DF3E693RP`), Sentry (EU)
- **Payments:** PayU (India / INR + 18% GST) and Dodo Payments (Merchant of Record outside India / USD, EUR, GBP), plus Apple/Google in-app billing (Expo mobile apps with on-device Google ML Kit face scan)

---

## The Short Answer: How It Costs ~₹15/Reel

They are **not** using expensive general-purpose AI video generation APIs (like Runway Gen-4.5 at ~\$0.12/s ≈ ₹11.1/s, which would cost ~₹333 for a 30s reel).

Instead, they use a **3-tier hybrid pipeline** that replaces most/all video-gen API calls with cheap/free building blocks, composited server-side with **FFmpeg (`Lavf63.16.100`, `libx264`)**:

1. **Talking humans (`talk.mp4`, `podcast.mp4`) → Hybrid Runway Avatar API + Motion Graphics**
   - They **do** call Runway's API for talking characters — specifically **Runway `/v1/avatar_videos`** (not cinematic text-to-video).
   - Confirmed directly by their Privacy Policy (`ex` array in [index-MPY4pHWC.js](site/assets/index-MPY4pHWC.js)):
     - **Runway:** *"makes people, voices and pictures. It gets the photos, voice recording and words these need"* / *"Runway makes the talking character and the voice copy, and keeps them for us."*
     - **ElevenLabs:** *"turns the speech in videos you filmed, and what you say to tell us about a video, into text. It also provides voices through Runway."*
   - **AND** only ~half of a talking reel actually shows the talking face! In `talk.mp4` (26.8s), roughly ~14s shows Maya talking (including one `half` screen and one small `corner` PiP); the other ~13s is pure HTML/CSS motion-graphics cards, Wikimedia photos, and static AI images.

2. **Animated characters (`animated.mp4` — Bobo & Chip) → ₹0 Video-Gen Cost (Procedural 3D)**
   - Frame inspection of `animated_full.png` and `animated_bobo_strip.jpg` shows crisp low-poly 3D primitives (capsules/spheres for Bobo, beveled boxes for Chip, sphere-cluster trees, flat ground plane with hard directional shadows) with simple mouth-state lip-sync and arm poses.
   - Rendered in-house (e.g., Three.js/WebGL or headless Blender) with **zero AI video API cost** — only LLM script + TTS + FFmpeg compositing.

3. **Faceless / Explainer / Travel / "Anything" (`explainer.mp4`, `travel.mp4`, `any.mp4`) → ₹0 Video-Gen Cost (Stills + Ken Burns + Motion Graphics)**
   - **`explainer.mp4` & `travel.mp4`:** Real CC-licensed photos from **Wikimedia** and **Wellcome Collection** (bottom-left attributions visible on frames; full library list in Privacy Policy: **Pexels, Pixabay, Openverse, Wikimedia, NASA, Wellcome Collection**) with slow Ken Burns zoom/pan + vector SVG maps + HTML/CSS diagrams.
   - **`any.mp4` (dragon in NYC):** **100% static AI images** (labeled `AI picture` bottom-left) with pure Ken Burns slow zoom — confirmed across 8 consecutive frames (2s strip `any_dragon_strip.jpg`) where zero pixels move internally inside the dragon illustration.

---

## Verified Unit Cost Math (Dec 2026, ~₹92.6 / USD)

Published **Runway Dev API** rates (`\$0.01 / credit`):

| Component | Published Rate | Example Usage (30s reel) | Est. Cost |
| :--- | :--- | :--- | :--- |
| **Runway `avatar_videos` video** | 1 credit / 3 sec | 14s hybrid talking head (5 cr) | \$0.05 (~₹4.63) |
| **Runway `avatar_videos` full 30s** | 1 credit / 3 sec | 30s talking head (10 cr) | \$0.10 (~₹9.26) |
| **Runway speech/script add-on** | 1 credit / 50 chars (min 2 cr) | ~450 chars (~9 cr) | \$0.09 (~₹8.33) |
| **Runway `gen4_image_turbo`** | 2 credits / image | 1–2 B-roll stills (2–4 cr) | \$0.02–\$0.04 (~₹1.85–₹3.70) |
| **Runway `gen4_image_turbo` (all-AI stills)** | 2 credits / image | 8–10 dragon stills (16–20 cr) | \$0.16–\$0.20 (~₹14.82–₹18.52) |
| **Runway `gen4_image` (720p)** | 5 credits / image | if used instead of turbo | \$0.05 / img (~₹4.63) |
| **OpenRouter (LLM script/vision)** | pennies per reel | Anthropic / Google models | ~\$0.005–\$0.02 (~₹0.50–₹1.85) |
| **Stock photos (Wikimedia/Pexels/etc.)** | Free APIs | explainer / travel / B-roll | ₹0 |
| **FFmpeg + Motion Graphics + 3D** | Self-hosted AWS | CPU render time | pennies |

- **Hybrid 30s talking reel (`talk.mp4` style):** ~₹15–₹17 per reel (≈ \$0.16–\$0.18)!
- **Full 30s talking reel (no cutaways):** ~₹17.60 (plus LLM ≈ ₹18–₹19)
- **All-AI-image 30s reel (`any.mp4` style, Turbo):** ~₹15–₹19 for 8–10 images (+ TTS/LLM)
- **Stock-only 30s reel (`explainer.mp4`, `travel.mp4`) & 3D `animated.mp4`:** mostly just TTS + LLM (lowest COGS of all!).
- **Comparison — why NOT Gen-4.5 video?** At 12 credits/s (\$0.12/s), 30s would cost **\$3.60 ≈ ₹333/reel** (~20× more expensive).

### Compare to Their Selling Price (INR Packs, +18% GST)

| Pack | Minutes | Price (INR) | Effective ₹/min | Selling ₹ / 30s Real Reel | Selling ₹ / 30s Faceless or Animated |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Starter | 5 | ₹499 | ₹99.8 | ~₹49.9 | ~₹25.0 |
| Creator | 20 | ₹1,899 | ₹95.0 | ~₹47.5 | ~₹23.8 |
| Pro | 60 | ₹5,499 | ₹91.7 | ~₹45.8 | ~₹22.9 |
| Studio | 160 | ₹14,499 | ₹90.6 | ~₹45.3 | ~₹22.7 |

Billing formula (`Cb` in bundle):
- `real` person on camera: **1 minute billed per 1 minute of video**
- `animated` / `none` (faceless): **half rate** (`ceil(length / 2)`)
- `you` (editing user's own uploaded footage): **1 minute billed per 6 minutes of footage** (min 1 min)

At ~₹15 COGS vs ~₹45 selling price for a 30s real-person reel, gross margin is **~67%** (higher on stock/3D reels).

---

## Full Subprocessor Stack (from Privacy Policy `o7` & `ex`)

- **AWS (Mumbai):** servers, database, private S3 storage (signed expiring URLs), CloudFront video delivery, email
- **Runway:** talking characters, voice copies, AI images
- **ElevenLabs:** speech-to-text (user uploads & voice prompts) + voices via Runway
- **OpenRouter (Anthropic, Google, etc.):** script writing, listening to voice recordings, analyzing uploaded videos/photos/screenshots
- **Firecrawl:** reading public web pages (channel study / fact checking)
- **Picture libraries:** Pexels, Pixabay, Openverse, Wikimedia, NASA, Wellcome Collection
- **Google ML Kit:** on-device face scan detection in mobile apps (Expo)
- **Payments:** PayU (INR), Dodo Payments (USD/EUR/GBP), Apple & Google IAP
- **Analytics / Errors:** Mixpanel (EU), Google Analytics (`G-2DF3E693RP`), Sentry (EU)

---

## Reusable Motion-Graphics / Shot Engine

All 6 sample videos share the same deterministic rendering pipeline (`ffprobe` confirms `Lavf63.16.100`, `libx264`, `540×960` preview @ `30fps`, `yuv420p`, `aac 48kHz stereo`, metadata tag `comment: AI-generated with contentbot`):

- **20 Shot / Layout Templates (`T6`):**
  `close`, `medium`, `side`, `corner`, `half`, `behind`, `screen`, `split`, `wide`, `full`, `card`, `stack`, `compare`, `labels`, `title`, `number`, `list`, `steps`, `quote`, `map`
- **36 Built-in Look Presets (`E3`)** across 6 groups (`clean`, `loud`, `fun`, `elegant`, `film`, `tech`), driven by design tokens:
  - **9 Fonts (`_3`):** `sans`, `serif`, `round`, `tall`, `wide`, `mono`, `elegant`, `hand`, `comic` (CSS loads Google/Geist fonts including `Anton`, `Bangers`, `Caveat`, `DM Serif Display`, `Baloo 2`, `Unbounded`, `Lora`, `Geist Sans/Mono/Pixel`)
  - **11 Caption styles (`v3`):** `box`, `outline`, `plain`, `pop`, `marker`, `one`, `build`, `line`, `strip`, `neon`, `none`
  - **12 Word-motion modes (`x3`):** `clean`, `editorial`, `kinetic`, `poster`, `bouncy`, `cutout`, `handmade`, `flips`, `typed`, `neon`, `glitch`, `cinema`
  - **14 Cut transitions (`S3`):** `straight`, `smooth`, `slides`, `punchy`, `shapes`, `blocks`, `turns`, `doors`, `film`, `flashes`, `tv`, `glitch`, `paper`, `mixed`
  - **8 Color grades (`w3`):** CSS `filter` strings (`contrast`, `saturate`, `sepia`, `brightness`, `hue-rotate`, `grayscale`)
  - **3 Energy levels (`y3`):** `calm`, `steady`, `lively`
- **16 Languages (`rb`):** `en`, `es`, `fr`, `de`, `it`, `pt`, `nl`, `pl`, `sv`, `da`, `no`, `fi`, `cs`, `ro`, `hu`, `hi`
- **8 Formats (`$`):** `talk`, `podcast`, `explainer`, `travel`, `story`, `list`, `montage`, `any`

---

## Sample Video Metadata (`site/videos/*.mp4`)

| File | Duration | Size | Video Bitrate / Stream | Audio | Notable Visual Clues |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `talk.mp4` | 26.83s | 1.46 MB | H.264 High 540×960 30fps | AAC 48kHz stereo 96k | ~14s Maya talking head + `half`/`corner`/list/polaroid/title cards |
| `podcast.mp4` | 35.23s | 2.19 MB | H.264 High 540×960 30fps | AAC 48kHz stereo 96k | 2 characters (Arjun & Maya) + `split`/list/photo cards/corner PiP |
| `explainer.mp4` | 30.00s | 2.72 MB | H.264 High 540×960 30fps | AAC 48kHz stereo 96k | 100% Wikimedia/Wellcome photos + SVG callouts/step chart |
| `travel.mp4` | 40.13s | 3.16 MB | H.264 High 540×960 30fps | AAC 48kHz stereo 96k | 100% Wikimedia photos + SVG Japan map + polaroid food stack |
| `animated.mp4` | 30.00s | 1.74 MB | H.264 High 540×960 30fps | AAC 48kHz stereo 96k | Low-poly 3D Bobo & Chip + Wikimedia/AI cat B-roll stills |
| `any.mp4` | 30.00s | 3.18 MB | H.264 High 540×960 30fps | AAC 48kHz stereo 80k | Static AI dragon stills (`AI picture`) + Ken Burns zoom + SVG labels |

---

## Files Extracted in This Workspace

- `site/index.html`, `site/headers.txt` — entry HTML & CloudFront/S3 headers
- `site/assets/index-MPY4pHWC.js`, `site/assets/index-lW7L1jSC.css` — main Vite bundle (contains catalog, pricing, legal/subprocessors, look engine)
- `site/assets/StudioRoutes-CAugiGm_.js`, `site/assets/StudioRoutes-geDtmmml.css` — authenticated studio UI chunk (46 API endpoint patterns, upload/editing flows, face-scan handoff)
- `site/assets/bugs-BZNqEF9A.js` — Sentry SDK chunk
- `site/extracted_index_app.js`, `site/app_clean.js` — isolated app code slices (without GSAP vendor section)
- `site/videos/*.mp4` — all 6 public showcase reels
- `site/frames/*_sheet.jpg` — 0.5 fps contact sheets of all 6 reels
- `site/frames/*_strip.jpg` — 4 fps consecutive-frame strips proving lip-sync vs static Ken Burns vs 3D primitives
- `site/frames/*_full.png` — single full-res frames from `talk.mp4`, `any.mp4`, `animated.mp4`

---

## Caveats / Unverified Internals

- Source maps (`*.js.map`) return `403`, and backend API routes (`/api/*`) require auth, so exact server-side framework code (e.g., whether the HTML/CSS cards are rasterized via Playwright/Remotion/Chromium and whether the 3D scene uses Three.js vs Blender) cannot be seen from public assets alone — those specific renderer choices are inferred from the CSS/GSAP/HTML structure, `Lavf63.16.100` FFmpeg output, and frame geometry.
- Exact negotiated/enterprise Runway pricing or caching of reusable character clips could lower unit cost even further than published pay-as-you-go rates.
