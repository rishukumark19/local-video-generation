# Unsloth Local Planner Spec (Phase 5)

Goal: Replace optional cloud script calls with a tiny, fine-tuned **local Ollama GGUF** trained with **Unsloth** that converts any plain topic into a valid `beat_registry.mjs` JSON storyboard at `₹0`.

## Target JSON Output Schema
The model must emit **only** a JSON array matching `studio/lib/beats/beat_registry.mjs`:
- Allowed `type` values: `photo_stamp`, `stat_bars`, `depth_gauge`, `atlas_routes`, `cutaway_layers`, `split_compare`, `shockwave_sim`, `map_finale`.
- Target length: **10–13 beats** (`~35–45s` total at `158–169 WPM`).
- Every beat carries: `type`, `badge`, `headline` (≤ 4 punchy words), `narration` (conversational, 1 crisp clause), `credit`, plus type-specific fields (`bars`, `layers`, `nodes`, `primaryValue`, etc.).
- **Rule:** Never repeat the same `type` back-to-back. Open with a hook (`photo_stamp` or `shockwave_sim`), resolve with `map_finale` or `photo_stamp`.

## Training Workflow (GPU Machine / Colab Free Tier)
1. Collect **30–60 verified storyboards** from high-performing reels (start with `mona_tabloid`, `shinkansen_blueprint`, `cables_atlas` rewritten as beat JSON).
2. Fine-tune a small instruct base (`Qwen2.5-3B-Instruct` or `Llama-3.2-3B-Instruct`) with **Unsloth QLoRA** (`r=16`, `lora_alpha=16`, 3 epochs, JSON-only assistant outputs).
3. Export quantized **`Q4_K_M` GGUF** (~2 GB) and register it in Ollama:
   ```bash
   ollama create reel-planner -f Modelfile
   ```
4. Point Reel Studio **Settings → Local AI (Ollama)** at `http://127.0.0.1:11434` and model `reel-planner`.
5. Validate every output through `validateStoryboard()` in `studio/lib/beats/beat_registry.mjs` (falls back gracefully to `planner.mjs` on invalid JSON).
