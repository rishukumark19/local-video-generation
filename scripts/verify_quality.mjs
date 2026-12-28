#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const STUDIO = path.join(ROOT, "studio");
const LIVE = process.argv.includes("--live");

let passed = 0;
let failed = 0;

function check(label, fn) {
  try {
    const info = fn();
    passed++;
    console.log(`  PASS  ${label}${info ? ` (${info})` : ""}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL  ${label}: ${err?.message || err}`);
  }
}

async function checkAsync(label, fn) {
  try {
    const info = await fn();
    passed++;
    console.log(`  PASS  ${label}${info ? ` (${info})` : ""}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL  ${label}: ${err?.message || err}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

console.log("==> Reel Studio Golden Verification Gate");

// 1. Required files, docs, fonts, starter media & graphify
const requiredPaths = [
  "AGENTS.md",
  "CLAUDE.md",
  "README.md",
  "setup.sh",
  "Dockerfile",
  "docs/PROGRESS.md",
  "docs/LEARNINGS.md",
  "docs/ROADMAP.md",
  "docs/UNSLOTH_PLANNER_SPEC.md",
  "graphify-out/GRAPH_REPORT.md",
  "graphify-out/graph.json",
  "studio/QUALITY_CHECKLIST.md",
  "studio/requirements.txt",
  "studio/server.mjs",
  "studio/public/index.html",
  "studio/public/styles.css",
  "studio/public/app_simple.js",
  "studio/lib/beats/beat_registry.mjs",
  "studio/lib/beats/beat_library.html",
  "studio/assets/editorial_media/thumbs/mona.jpg",
  "studio/assets/editorial_media/thumbs/shink.jpg",
  "studio/assets/editorial_media/thumbs/cables.jpg",
];
check("Required repo files present", () => {
  const missing = requiredPaths.filter((rel) => !fs.existsSync(path.join(ROOT, rel)));
  assert(missing.length === 0, `Missing: ${missing.join(", ")}`);
  return `${requiredPaths.length} files`;
});

check("Bundled fonts present", () => {
  const fontsDir = path.join(STUDIO, "assets", "fonts");
  const ttfs = fs.readdirSync(fontsDir).filter((f) => f.endsWith(".ttf"));
  assert(ttfs.length >= 6, `Expected >=6 fonts, found ${ttfs.length}`);
  return `${ttfs.length} fonts`;
});

// 2. JavaScript / Shell / Python syntax
const jsFiles = [
  "studio/server.mjs",
  "studio/public/app_simple.js",
  "studio/lib/render_editorial_local.mjs",
  "studio/lib/render.mjs",
  "studio/lib/audio.mjs",
  "studio/lib/catalog.mjs",
  "studio/lib/media.mjs",
  "studio/lib/planner.mjs",
  "studio/lib/prosody.mjs",
  "studio/lib/beats/beat_registry.mjs",
  "scripts/verify_quality.mjs",
];
check("JavaScript syntax (node --check)", () => {
  for (const rel of jsFiles) {
    execFileSync("node", ["--check", path.join(ROOT, rel)], { stdio: "pipe" });
  }
  return `${jsFiles.length} modules`;
});

check("Shell script syntax (bash -n)", () => {
  for (const rel of ["setup.sh", "scripts/update_graph.sh", "scripts/pre-commit", "scripts/install_hooks.sh"]) {
    execFileSync("bash", ["-n", path.join(ROOT, rel)], { stdio: "pipe" });
  }
  return "4 scripts";
});

const venvPy = path.join(STUDIO, ".venv", "bin", "python");
if (fs.existsSync(venvPy)) {
  check("Python syntax (py_compile)", () => {
    const pys = ["studio/lib/tts_kokoro.py", "studio/lib/tts_edge.py", "studio/lib/render_editorial_frames.py", "studio/lib/render_cinema.py"];
    execFileSync(venvPy, ["-m", "py_compile", ...pys.map((r) => path.join(ROOT, r))], { stdio: "pipe" });
    return `${pys.length} scripts`;
  });
}

// 3. Locked voice contract + Beat Library contract
await checkAsync("Locked voices contract (strictly 2 voices)", async () => {
  const mod = await import(pathToFileURL(path.join(STUDIO, "lib/render_editorial_local.mjs")).href);
  const keys = Object.keys(mod.LOCKED_VOICES || {});
  assert(keys.length === 2 && keys.includes("mona_male") && keys.includes("train_female"), `Unexpected voices: ${keys.join(", ")}`);
  assert(mod.resolveLockedVoice("unknown_voice").id === "mona_male", "Fallback must resolve to mona_male");
  return keys.join(", ");
});

await checkAsync("Composable Beat Library schema validation", async () => {
  const mod = await import(pathToFileURL(path.join(STUDIO, "lib/beats/beat_registry.mjs")).href);
  const valid = mod.validateStoryboard([
    { type: "photo_stamp", headline: "TEST HOOK", badge: "1911", narration: "A test opening line.", imageKey: "hero" },
    { type: "stat_bars", headline: "REAL GAINS", narration: "Numbers tell the story.", bars: [{ label: "ENERGY", value: 15, suffix: "%" }] },
  ]);
  assert(valid.ok && valid.beats.length === 2, `Storyboard validation failed: ${(valid.errors || []).join("; ")}`);
  return `${Object.keys(mod.BEAT_TYPES).length} beat types`;
});

// 4. Master MP4 quality audit (checks any locked masters present in studio/outputs/)
const masters = ["mona_lisa_13cut_local0.mp4", "shinkansen_13cut_local0.mp4", "cables_13cut_local0.mp4"];
const presentMasters = masters.filter((f) => fs.existsSync(path.join(STUDIO, "outputs", f)));
if (presentMasters.length) {
  for (const name of presentMasters) {
    check(`Master QA: ${name}`, () => {
      const fp = path.join(STUDIO, "outputs", name);
      const probeRaw = execFileSync("ffprobe", [
        "-v", "error",
        "-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate",
        "-show_entries", "format=duration",
        "-of", "json",
        fp,
      ], { encoding: "utf-8" });
      const info = JSON.parse(probeRaw);
      const vs = (info.streams || []).find((s) => s.codec_type === "video");
      const as = (info.streams || []).find((s) => s.codec_type === "audio");
      assert(vs && vs.width === 1080 && vs.height === 1920, `Expected 1080x1920, got ${vs?.width}x${vs?.height}`);
      assert(vs.r_frame_rate === "30/1", `Expected 30/1 fps, got ${vs.r_frame_rate}`);
      assert(as && Number(as.sample_rate) === 48000, `Expected 48000 Hz audio, got ${as?.sample_rate}`);

      const ffRes = spawnSync("ffmpeg", ["-i", fp, "-af", "volumedetect,silencedetect=n=-38dB:d=0.35", "-f", "null", "-"], { encoding: "utf-8", maxBuffer: 8 * 1024 * 1024 });
      const stderr = String(ffRes.stderr || "");
      const mean = Number((/mean_volume:\s*([-\d.]+)\s*dB/.exec(stderr) || [])[1]);
      const peak = Number((/max_volume:\s*([-\d.]+)\s*dB/.exec(stderr) || [])[1]);
      const silences = (stderr.match(/silence_start:/g) || []).length;
      assert(Number.isFinite(mean) && mean >= -20 && mean <= -15, `Mean dB out of range: ${mean}`);
      assert(Number.isFinite(peak) && peak <= -1.0, `Peak dB too hot: ${peak}`);
      assert(silences === 0, `Found ${silences} silent gap(s) >= 0.35s`);
      return `${Number(info.format.duration).toFixed(1)}s · ${mean}dB/${peak}dB · 0 gaps`;
    });
  }
} else {
  console.log("  SKIP  Master MP4 audit (no rendered masters in studio/outputs/ yet)");
}

// 5. Optional live HTTP checks
if (LIVE) {
  await checkAsync("Live /api/config & /api/samples", async () => {
    const cfg = await fetch("http://127.0.0.1:4173/api/config").then((r) => r.json());
    assert((cfg.lockedVoices || []).length === 2, "Live /api/config must expose strictly 2 locked voices");
    const samp = await fetch("http://127.0.0.1:4173/api/samples").then((r) => r.json());
    assert(Array.isArray(samp.samples), "Missing samples array");
    for (const s of samp.samples) {
      const tr = await fetch(`http://127.0.0.1:4173${s.thumb}`);
      assert(tr.ok, `Thumb ${s.thumb} returned HTTP ${tr.status}`);
    }
    return `${samp.samples.length} sample(s) OK`;
  });
}

console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
process.exit(failed === 0 ? 0 : 1);
