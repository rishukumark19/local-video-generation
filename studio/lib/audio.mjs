import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VENV_PY = path.resolve(__dirname, "..", ".venv", "bin", "python");
const TTS_SCRIPT = path.join(__dirname, "tts_edge.py");
const KOKORO_SCRIPT = path.join(__dirname, "tts_kokoro.py");
const KOKORO_MODEL = path.resolve(__dirname, "..", "assets", "kokoro", "kokoro-v1.0.onnx");
const KOKORO_VOICES_BIN = path.resolve(__dirname, "..", "assets", "kokoro", "voices-v1.0.bin");

export function hasEdgeTts() {
  return fs.existsSync(VENV_PY) && fs.existsSync(TTS_SCRIPT);
}

export function hasKokoroTts() {
  return fs.existsSync(VENV_PY) && fs.existsSync(KOKORO_SCRIPT) && fs.existsSync(KOKORO_MODEL) && fs.existsSync(KOKORO_VOICES_BIN);
}

export function defaultKokoroVoice(speaker = "") {
  return speaker === "chip" ? "af_heart" : "am_michael";
}

export async function synthesizeKokoroScenes(scenesPayload, outDir) {
  if (!hasKokoroTts()) throw new Error("Kokoro model files not found in studio/assets/kokoro/");
  fs.mkdirSync(outDir, { recursive: true });
  const payload = JSON.stringify({
    modelPath: KOKORO_MODEL,
    voicesPath: KOKORO_VOICES_BIN,
    outDir,
    scenes: scenesPayload,
  });

  const stdout = await new Promise((resolve, reject) => {
    const child = execFile(
      VENV_PY,
      [KOKORO_SCRIPT],
      { maxBuffer: 12 * 1024 * 1024, timeout: 180000 },
      (err, out, stderr) => {
        if (err) reject(new Error(`Kokoro failed: ${(stderr || err.message).slice(-320)}`));
        else resolve(out);
      },
    );
    child.stdin.write(payload);
    child.stdin.end();
  });

  const parsed = JSON.parse(stdout.trim().split("\n").pop());
  const out = [];
  for (const r of parsed.results || []) {
    const duration = r.ok && r.path ? await probeAudioDuration(r.path) : 0;
    out.push({ ...r, duration });
  }
  return out;
}

export function defaultVoiceForLanguage(lang = "en", speaker = "") {
  const map = {
    en: speaker === "chip" ? "en-US-AriaNeural" : "en-US-GuyNeural",
    hi: speaker === "chip" ? "hi-IN-SwaraNeural" : "hi-IN-MadhurNeural",
    es: "es-ES-AlvaroNeural",
    fr: "fr-FR-HenriNeural",
    de: "de-DE-ConradNeural",
    it: "it-IT-DiegoNeural",
    pt: "pt-BR-AntonioNeural",
  };
  return map[lang] || "en-US-GuyNeural";
}

export async function probeAudioDuration(filePath) {
  const { stdout } = await execFileAsync("ffprobe", [
    "-v", "error",
    "-show_entries", "format=duration",
    "-of", "csv=p=0",
    filePath,
  ]);
  const d = parseFloat(stdout.trim());
  return Number.isFinite(d) && d > 0 ? d : 0;
}

export async function synthesizeEdgeScenes(items, outDir) {
  if (!hasEdgeTts()) throw new Error("edge-tts venv not found at studio/.venv");
  fs.mkdirSync(outDir, { recursive: true });
  const payload = JSON.stringify({ items, outDir });

  const stdout = await new Promise((resolve, reject) => {
    const child = execFile(
      VENV_PY,
      [TTS_SCRIPT],
      { maxBuffer: 8 * 1024 * 1024, timeout: 150000 },
      (err, out, stderr) => {
        if (err) reject(new Error(`edge-tts failed: ${(stderr || err.message).slice(0, 260)}`));
        else resolve(out);
      },
    );
    child.stdin.write(payload);
    child.stdin.end();
  });

  const parsed = JSON.parse(stdout);
  const out = [];
  for (const r of parsed.results || []) {
    const duration = r.ok && r.path ? await probeAudioDuration(r.path) : 0;
    out.push({ ...r, duration });
  }
  return out;
}

// Generates a royalty-free ambient music bed (no external downloads needed)
export async function generateMusicBed(mood, totalDur, workDir) {
  if (mood === "none") return null;
  const dur = Math.max(2, totalDur + 0.5);
  const outPath = path.join(workDir, `music-${mood}.wav`);
  const fadeOutSt = Math.max(0.5, dur - 1.6).toFixed(2);

  // Soft cinematic ambient chord pad (Cmaj7 -> Am7 -> Fmaj7 -> G6)
  const ambientExpr =
    "0.085*sin(2*PI*130.81*t)*if(lt(mod(t,16),8),1,0.5)" +
    "+0.075*sin(2*PI*164.81*t)" +
    "+0.065*sin(2*PI*196.00*t)" +
    "+0.055*sin(2*PI*(if(lt(mod(t,16),8),246.94,220.00))*t)" +
    "+0.045*sin(2*PI*(if(lt(mod(t,16),8),329.63,261.63))*t)" +
    "+0.030*sin(2*PI*(if(lt(mod(t,8),4),392.00,329.63))*t)*(0.5+0.5*sin(2*PI*0.25*t))";

  // Light upbeat warm rhythmic pulse (marimba arpeggio + sub)
  const upbeatExpr =
    "0.11*sin(2*PI*(if(lt(mod(t,4),1),261.63,if(lt(mod(t,4),2),329.63,if(lt(mod(t,4),3),392.00,329.63))))*t)*exp(-4.2*mod(t,0.5))" +
    "+0.08*sin(2*PI*110*t)*exp(-3.0*mod(t,1.0))" +
    "+0.04*sin(2*PI*523.25*t)*exp(-6.5*mod(t,0.5))";

  // Moody documentary tension pulse (D minor sub heartbeat + slow drone)
  const tensionExpr =
    "0.12*sin(2*PI*73.42*t)*(0.6+0.4*exp(-5.0*mod(t,1.0)))" +
    "+0.055*sin(2*PI*110.00*t)" +
    "+0.045*sin(2*PI*(if(lt(mod(t,8),4),174.61,164.81))*t)*(0.5+0.5*sin(2*PI*0.3*t))" +
    "+0.03*sin(2*PI*293.66*t)*exp(-6.0*mod(t,0.5))";

  // Warm lo-fi detuned electric-piano chords (Fmaj7 -> Em7 -> Dm7 -> Cmaj7)
  const lofiExpr =
    "0.075*sin(2*PI*(if(lt(mod(t,8),2),174.61,if(lt(mod(t,8),4),164.81,if(lt(mod(t,8),6),146.83,130.81))))*t)*exp(-0.9*mod(t,2.0))" +
    "+0.060*sin(2*PI*(if(lt(mod(t,8),2),220.00,if(lt(mod(t,8),4),196.00,if(lt(mod(t,8),6),174.61,164.81))))*t+0.2)*exp(-0.9*mod(t,2.0))" +
    "+0.048*sin(2*PI*(if(lt(mod(t,8),2),261.63,if(lt(mod(t,8),4),246.94,if(lt(mod(t,8),6),220.00,196.00))))*t)*exp(-1.1*mod(t,2.0))" +
    "+0.035*sin(2*PI*(if(lt(mod(t,8),2),329.63,if(lt(mod(t,8),4),293.66,if(lt(mod(t,8),6),261.63,246.94))))*t)*exp(-1.2*mod(t,2.0))";

  const expr = { ambient: ambientExpr, upbeat: upbeatExpr, tension: tensionExpr, lofi: lofiExpr }[mood] || ambientExpr;
  const lpFreq = mood === "upbeat" ? 2600 : mood === "lofi" ? 1150 : mood === "tension" ? 1050 : 1400;
  await execFileAsync("ffmpeg", [
    "-y", "-loglevel", "error",
    "-f", "lavfi", "-t", String(dur.toFixed(2)),
    "-i", `aevalsrc='${expr}|${expr}':s=48000`,
    "-af", `lowpass=f=${lpFreq},afade=t=in:st=0:d=1.0,afade=t=out:st=${fadeOutSt}:d=1.5`,
    outPath,
  ]);
  return outPath;
}

// Short subtle filtered noise whoosh for scene cuts (0.36s)
export async function generateWhooshSfx(workDir) {
  const outPath = path.join(workDir, "whoosh.wav");
  await execFileAsync("ffmpeg", [
    "-y", "-loglevel", "error",
    "-f", "lavfi", "-t", "0.36",
    "-i", "anoisesrc=color=pink:amplitude=0.45:sample_rate=48000",
    "-af", "bandpass=f=900:width_type=h:w=1200,afade=t=in:st=0:d=0.14,afade=t=out:st=0.14:d=0.22,volume=0.35,aformat=channel_layouts=stereo",
    outPath,
  ]);
  return outPath;
}

// Crisp tonal pop for callout pills & staggered card entrances (0.11s)
export async function generatePopSfx(workDir) {
  const outPath = path.join(workDir, "pop.wav");
  await execFileAsync("ffmpeg", [
    "-y", "-loglevel", "error",
    "-f", "lavfi", "-t", "0.11",
    "-i", "aevalsrc='0.32*sin(2*PI*(520+680*exp(-22*t))*t)*exp(-26*t)|0.32*sin(2*PI*(520+680*exp(-22*t))*t)*exp(-26*t)':s=48000",
    outPath,
  ]);
  return outPath;
}

// Soft low paper-thump slap for Polaroid drops (0.16s)
export async function generateSlapSfx(workDir) {
  const outPath = path.join(workDir, "slap.wav");
  await execFileAsync("ffmpeg", [
    "-y", "-loglevel", "error",
    "-f", "lavfi", "-t", "0.16",
    "-i", "anoisesrc=color=white:amplitude=0.35:sample_rate=48000",
    "-af", "lowpass=f=520,afade=t=in:st=0:d=0.012,afade=t=out:st=0.02:d=0.14,volume=0.48,aformat=channel_layouts=stereo",
    outPath,
  ]);
  return outPath;
}

// Subtle mechanical tick burst for number counter roll-up (0.85s)
export async function generateTickBurstSfx(workDir) {
  const outPath = path.join(workDir, "ticks.wav");
  await execFileAsync("ffmpeg", [
    "-y", "-loglevel", "error",
    "-f", "lavfi", "-t", "0.85",
    "-i", "aevalsrc='0.22*sin(2*PI*1850*t)*exp(-65*mod(t,0.085))|0.22*sin(2*PI*1850*t)*exp(-65*mod(t,0.085))':s=48000",
    outPath,
  ]);
  return outPath;
}
