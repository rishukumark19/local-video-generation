import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { synthesizeKokoroScenes } from "./audio.mjs";

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STUDIO = path.resolve(__dirname, "..");
const VENV_PY = path.join(STUDIO, ".venv", "bin", "python");
const PY_WORKER = path.join(__dirname, "render_editorial_frames.py");

export const LOCKED_VOICES = {
  mona_male: {
    id: "mona_male",
    label: "Male",
    fullLabel: "Male (Mona Lisa · Tight)",
    kokoroVoice: "am_michael:0.65+bm_fable:0.35",
    speed: 1.04,
    voDelay: 0.04,
    tailPad: 0.14,
    targetWpm: 169,
  },
  train_female: {
    id: "train_female",
    label: "Female",
    fullLabel: "Female (Shinkansen · Steady)",
    kokoroVoice: "af_heart:0.55+am_adam:0.45",
    speed: 1.03,
    voDelay: 0.08,
    tailPad: 0.25,
    targetWpm: 158,
  },
};

export function resolveLockedVoice(voiceId = "mona_male") {
  if (voiceId === "train_female" || voiceId === LOCKED_VOICES.train_female.kokoroVoice) {
    return LOCKED_VOICES.train_female;
  }
  return LOCKED_VOICES.mona_male;
}

export const EDITORIAL_PACKS = {
  mona_tabloid: {
    id: "mona_tabloid",
    name: "Tabloid Heist (1911 Mona Lisa)",
    theme: "Newsprint Cream · Police Red · Mustard",
    palette: ["#f3ede1", "#111111", "#c92a2a", "#f7c948"],
    template: "mona_13cut.html",
    defaultVoiceId: "mona_male",
    defaultVoice: LOCKED_VOICES.mona_male.kokoroVoice,
    defaultMusic: "heist",
    referenceVideo: "/outputs/mona_lisa_13cut_local0.mp4",
    mediaDir: "mona_media",
    imageMap: {
      monalisa: "monalisa.jpg",
      emptywall: "emptywall.jpg",
      peruggia: "peruggia.jpg",
      newspaper: "newspaper.jpg",
      peruggiaHead: "peruggia_head.png",
    },
    beats: [
      { id: "b1_news", kind: "Photo + Stamp", dark: false, minDur: 1.65, credit: "Le Petit Parisien · Dec 13, 1913 (PD)", text: "In nineteen eleven," },
      { id: "b2_smock", kind: "Collage Walk", dark: false, minDur: 2.8, credit: "Real PD mugshot + vector rig · ₹0 local", text: "one man walked straight into the Louvre wearing a white smock," },
      { id: "b3_vanish", kind: "Prop Lift", dark: false, minDur: 2.1, credit: "Mona Lisa · C2RMF (PD)", text: "and vanished with the Mona Lisa." },
      { id: "b4_hooks", kind: "Target Rings", dark: true, minDur: 2.6, credit: "Louvre empty wall · Aug 1911 (PD)", text: "He lifted the painting off four iron hooks," },
      { id: "b5_coat", kind: "Prop Tuck", dark: false, minDur: 2.1, credit: "Mona Lisa · C2RMF (PD)", text: "hid it under his coat," },
      { id: "b6_courtyard", kind: "Parallax Walk", dark: false, minDur: 2.4, credit: "Real PD mugshot + vector rig · ₹0 local", text: "and walked calmly out past the courtyard." },
      { id: "b7_peruggia", kind: "Mugshot Card", dark: true, minDur: 2.2, credit: "Police mugshot #378.699 · 1913 (PD)", text: "The thief was Vincenzo Peruggia —" },
      { id: "b8_frame", kind: "Clamp Animation", dark: false, minDur: 2.6, credit: "Mona Lisa · C2RMF (PD)", text: "a former museum worker who had literally helped frame the painting." },
      { id: "b9_clock", kind: "Spinning Clock", dark: true, minDur: 2.6, credit: "Louvre empty wall · Aug 1911 (PD)", text: "For twenty-eight hours, nobody noticed it was gone." },
      { id: "b10_trunk", kind: "Trunk + Calendar", dark: false, minDur: 2.9, credit: "Mona Lisa · C2RMF (PD)", text: "It stayed hidden inside his trunk for more than two years." },
      { id: "b11_ignored", kind: "Vector Passerby", dark: false, minDur: 2.4, credit: "Mona Lisa · C2RMF (PD)", text: "Until that morning, crowds barely paused in front of her." },
      { id: "b12_crowds", kind: "Crowd Rise", dark: true, minDur: 2.8, credit: "Louvre empty wall · Aug 1911 (PD)", text: "Suddenly, thousands lined up just to stare at an empty wall." },
      { id: "b13_finale", kind: "Map + Finale", dark: true, minDur: 4.8, credit: "Le Petit Parisien (1913) · C2RMF (PD)", text: "The heist failed in Florence — but it turned a quiet portrait into the most famous painting on Earth." },
    ],
  },
  shinkansen_blueprint: {
    id: "shinkansen_blueprint",
    name: "Blueprint Explainer (Shinkansen 500)",
    theme: "Drafting Grid · Cobalt · Teal · Vermilion",
    palette: ["#f3f6f8", "#0052cc", "#00897b", "#ff4d2e"],
    template: "shinkansen_13cut.html",
    defaultVoiceId: "train_female",
    defaultVoice: LOCKED_VOICES.train_female.kokoroVoice,
    defaultMusic: "marimba",
    referenceVideo: "/outputs/shinkansen_13cut_local0.mp4",
    mediaDir: "shinkansen_media",
    imageMap: {
      shinkansen0: "shinkansen0_fuji.jpg",
      shinkansen500: "shinkansen500.jpg",
      kingfisher: "kingfisher.jpg",
      fujiTrain: "fuji_train.jpg",
    },
    beats: [
      { id: "s1_year", kind: "Photo + Stamp", dark: true, minDur: 1.75, credit: "0-Series Shinkansen · Mt. Fuji (CC)", text: "In nineteen eighty-nine," },
      { id: "s2_speed", kind: "Vector Train + Gauge", dark: false, minDur: 3.0, credit: "Pure Canvas2D vector · ₹0 local", text: "Japan's bullet trains hit nearly three hundred kilometers an hour." },
      { id: "s3_problem", kind: "Tunnel Cutaway", dark: false, minDur: 1.5, credit: "Engineering cutaway · ₹0 local", text: "One problem:" },
      { id: "s4_piston", kind: "Pressure Sim", dark: true, minDur: 2.3, credit: "Micro-pressure simulation · ₹0 local", text: "they acted like a giant piston," },
      { id: "s5_bang", kind: "Shockwave Rings", dark: false, minDur: 2.6, credit: "Sonic boom diagram · ₹0 local", text: "firing a deafening shockwave out the other end." },
      { id: "s6_engineer", kind: "Blueprint Specs", dark: true, minDur: 3.1, credit: "JR-West · Eiji Nakatsu design study", text: "An engineer named Eiji Nakatsu needed a way to slice through air," },
      { id: "s7_bird", kind: "Photo + Reticle", dark: true, minDur: 2.2, credit: "Alcedo atthis · Wikimedia (CC BY-SA 2.5)", text: "and he happened to be a birdwatcher." },
      { id: "s8_dive", kind: "Vector Dive Sim", dark: false, minDur: 2.9, credit: "Pure Canvas2D vector · ₹0 local", text: "He remembered watching a kingfisher plunge straight into water," },
      { id: "s9_beak", kind: "CFD Streamlines", dark: true, minDur: 2.8, credit: "Streamline comparison · ₹0 local", text: "switching from air to water with almost no splash." },
      { id: "s10_morph", kind: "Beak → Nose Morph", dark: false, minDur: 2.3, credit: "Biomimicry alignment · ₹0 local", text: "So he reshaped the train's front nose," },
      { id: "s11_length", kind: "Photo + Caliper", dark: true, minDur: 2.2, credit: "JRW 500-Series · Wikimedia (CC)", text: "stretching it fifteen meters long." },
      { id: "s12_stats", kind: "Animated Stat Bars", dark: false, minDur: 3.2, credit: "Measured 500-Series performance gains", text: "It used fifteen percent less electricity, ran ten percent faster," },
      { id: "s13_finale", kind: "Glide + Fuji Finale", dark: true, minDur: 4.9, credit: "Shinkansen N700A · Mt. Fuji (Wikimedia)", text: "and silenced the boom — all because one engineer watched a tiny bird dive." },
    ],
  },
  cables_atlas: {
    id: "cables_atlas",
    name: "Abyssal Atlas (Undersea Cables)",
    theme: "Deep Ocean · Coral Amber · Seafoam",
    palette: ["#091f2c", "#53e3c6", "#ff8a3d", "#eef3f1"],
    template: "cables_13cut.html",
    defaultVoiceId: "mona_male",
    defaultVoice: LOCKED_VOICES.mona_male.kokoroVoice,
    tightTempo: true,
    defaultMusic: "ocean",
    referenceVideo: "/outputs/cables_13cut_local0.mp4",
    mediaDir: "cable_media",
    imageMap: {
      cableCross: "cable_cross.jpg",
      cableShip: "cable_ship.jpg",
      telegraph1858: "telegraph_1858.jpg",
      fiberGlow: "fiber_glow.jpg",
    },
    beats: [
      { id: "c1_myth", kind: "Myth Bust", minDur: 1.7, credit: "Illustrated diagram · ₹0 local", text: "You think the internet flies through space?" },
      { id: "c2_truth", kind: "Ocean Plunge", minDur: 2.1, credit: "Cross-section sim · ₹0 local", text: "Ninety-nine percent of it crosses the ocean floor." },
      { id: "c3_count", kind: "Atlas Network", minDur: 2.5, credit: "Global cable atlas · ₹0 local", text: "Over five hundred fifty fiber-optic cables connect our continents." },
      { id: "c4_ship", kind: "Real Ship", minDur: 1.8, credit: "CS Cable Innovator · Wikimedia (CC)", text: "Special ships slowly unspool them," },
      { id: "c5_lay", kind: "Cable Lay Sim", minDur: 2.1, credit: "Illustrated cutaway · ₹0 local", text: "paying out thousands of kilometers across dark trenches." },
      { id: "c6_hair", kind: "Scale Compare", minDur: 2.4, credit: "70 µm hair vs 9 µm fiber core", text: "Inside, the glass fibers carrying your data are thinner than a hair." },
      { id: "c7_glow", kind: "Real Fiber", minDur: 1.6, credit: "Optical fiber · Wikimedia (CC)", text: "They pulse beams of laser light," },
      { id: "c8_bounce", kind: "Laser Bounce", minDur: 2.2, credit: "Total internal reflection · ₹0 local", text: "bouncing at two hundred thousand kilometers a second," },
      { id: "c9_depth", kind: "Depth Gauge", minDur: 2.1, credit: "Japan Trench ~8 km vs Everest 8.85 km", text: "resting nearly as deep as Mount Everest is tall." },
      { id: "c10_shark", kind: "Hazard Sim", minDur: 2.0, credit: "Historical cable bites · 1980s", text: "Down in the pitch dark, even sharks have bitten them." },
      { id: "c11_armor", kind: "Armor Layers", minDur: 2.6, credit: "HVDC Submarine Cable · CC BY-SA 3.0", text: "So engineers wrap that fragile glass in copper, steel, and thick armor." },
      { id: "c12_1858", kind: "1858 Archive", minDur: 2.3, credit: "Transatlantic Telegraph Map · 1858 (PD)", text: "The first transatlantic cable launched way back in eighteen fifty-eight." },
      { id: "c13_finale", kind: "Ocean Finale", minDur: 3.8, credit: "Global Submarine Network · ₹0 local", text: "Every message you send dives through total darkness — just to reach the other side." },
    ],
  },
};

async function ff(args) {
  await execFileAsync("ffmpeg", ["-y", "-loglevel", "error", ...args], { maxBuffer: 20 * 1024 * 1024 });
}

async function buildMusicWav(style, totalDur, outPath) {
  const py = `
import numpy as np, soundfile as sf
sr = 48000
dur = ${totalDur.toFixed(3)}
n = int(round(dur * sr))
t = np.arange(n, dtype=np.float32) / sr
style = ${JSON.stringify(style)}
rng = np.random.default_rng(11)
nz = rng.standard_normal(n).astype(np.float32)
hi = np.diff(nz, prepend=nz[0])

if style == "none":
    buf = np.zeros((n, 2), dtype=np.float32)
elif style == "ocean":
    # Deep ambient pulse + sonar ping arpeggio (warm atlas documentary)
    step = 0.5
    notes = np.array([146.83, 174.61, 220.00, 196.00], dtype=np.float32)
    idx = (np.floor(t / step).astype(np.int32)) % 4
    loc = np.mod(t, step)
    ph = np.cumsum(2*np.pi*notes[idx]/sr)
    ping = (np.sin(ph) + 0.25*np.sin(2*ph)) * np.exp(-5.2*loc) * (1.0 - np.exp(-60.0*loc)) * 0.14
    pad = (np.sin(2*np.pi*73.42*t) + 0.5*np.sin(2*np.pi*110.0*t)) * (0.065 + 0.025*np.sin(2*np.pi*0.22*t))
    shk = hi * np.exp(-38.0*np.mod(t + 0.25, 0.5)) * 0.022
    fade = np.minimum(1.0, t/0.35) * np.minimum(1.0, (dur-t)/1.0)
    buf = np.stack([(ping*0.85+pad+shk*0.9)*fade*0.85, (ping*1.12+pad+shk*1.1)*fade*0.85], axis=1)
elif style == "heist":
    step = 0.4839
    notes = np.array([110.0, 130.8, 146.8, 155.6, 164.8, 146.8, 130.8, 123.5], dtype=np.float32)
    idx = (np.floor(t / step).astype(np.int32)) % 8
    loc = np.mod(t, step)
    ph = np.cumsum(2*np.pi*notes[idx]/sr)
    bass = (np.sin(ph) + 0.4*np.sin(2*ph)) * np.exp(-6.2*loc) * 0.22
    pl_f = np.array([440.0, 523.25, 659.25, 493.88], dtype=np.float32)[(np.floor(t / (step*2)).astype(np.int32)) % 4]
    pl_ph = np.cumsum(2*np.pi*pl_f/sr)
    pizz = np.sin(pl_ph) * np.exp(-14.0*np.mod(t + step*0.5, step)) * 0.08
    shk = hi * np.exp(-48.0*np.mod(t + step*0.5, step)) * 0.035
    fade = np.minimum(1.0, t/0.25) * np.minimum(1.0, (dur-t)/0.9)
    L = (bass + pizz*0.85 + shk*0.9) * fade * 0.72
    R = (bass + pizz*1.1 + shk*1.1) * fade * 0.72
    buf = np.stack([L, R], axis=1)
else:
    # marimba default (crisp Japanese tech-minimalist)
    step = 0.22727
    notes = np.array([293.66, 329.63, 392.00, 440.00, 493.88, 440.00, 392.00, 329.63], dtype=np.float32)
    idx = (np.floor(t / step).astype(np.int32)) % 8
    loc = np.mod(t, step)
    ph = np.cumsum(2*np.pi*notes[idx]/sr)
    env = np.exp(-11.5*loc) * (1.0 - np.exp(-180.0*loc))
    mar = (np.sin(ph) + 0.32*np.sin(2*ph) + 0.12*np.sin(3*ph)) * env * 0.15
    pan = 0.5 + 0.22*np.sin(idx*1.1)
    b_notes = np.array([73.42, 98.00, 123.47, 110.00], dtype=np.float32)
    b_ph = np.cumsum(2*np.pi*b_notes[(np.floor(t/1.8182).astype(np.int32))%4]/sr)
    sub = np.sin(b_ph) * (0.48 + 0.52*np.exp(-5.5*np.mod(t, 0.45454))) * 0.17
    shk = hi * np.exp(-62.0*np.mod(t + step*0.5, step)) * 0.04
    fade = np.minimum(1.0, t/0.25) * np.minimum(1.0, (dur-t)/1.0)
    buf = np.stack([(mar*(1-pan*0.5)+sub+shk*0.9)*fade*0.8, (mar*(0.5+pan*0.5)+sub+shk*1.1)*fade*0.8], axis=1)

sf.write(${JSON.stringify(outPath)}, np.clip(buf, -0.95, 0.95), sr)
`;
  await execFileAsync(VENV_PY, ["-c", py], { maxBuffer: 4 * 1024 * 1024 });
}

async function buildFoleyStem(packId, beatCfg, totalDur, outPath) {
  const py = `
import json, sys, numpy as np, soundfile as sf
spec = json.load(open(sys.argv[1]))
sr = 48000
n = int(round(spec["totalDur"] * sr))
buf = np.zeros((n, 2), dtype=np.float32)
rng = np.random.default_rng(3)

def add_wave(t0, arr, vol=0.6):
    i0 = max(0, int(round(t0 * sr)))
    i1 = min(n, i0 + len(arr))
    if i1 > i0:
        seg = arr[:i1-i0] * vol
        buf[i0:i1, 0] += seg
        buf[i0:i1, 1] += seg

def tone(dur, f0, f1=None, decay=18.0, amp=0.35):
    tt = np.arange(int(dur*sr), dtype=np.float32) / sr
    if f1 is None: ph = 2*np.pi*f0*tt
    else: ph = np.cumsum(2*np.pi*(f0 + (f1-f0)*(tt/max(dur,1e-4)))/sr)
    return np.sin(ph) * np.exp(-decay*tt) * amp

def noise_burst(dur, amp=0.35, decay=16.0):
    tt = np.arange(int(dur*sr), dtype=np.float32) / sr
    nz = rng.standard_normal(len(tt)).astype(np.float32)
    return nz * np.exp(-decay*tt) * amp

cur = 0.0
for b in spec["beats"]:
    bid, d, sp = b["id"], float(b["duration"]), float(b.get("split", 0))
    if bid in ("b1_news", "s1_year", "b7_peruggia", "s7_bird"):
        add_wave(cur + 0.04, noise_burst(0.09, 0.25, 38), 0.7)
    elif bid in ("b2_smock", "b6_courtyard", "b11_ignored"):
        for k in range(5):
            if 0.3 + k*0.44 < d - 0.1:
                add_wave(cur + 0.3 + k*0.44, tone(0.09, 140, 65, 35, 0.32), 0.55)
    elif bid == "b3_vanish":
        add_wave(cur + 0.56, noise_burst(0.18, 0.32, 18), 0.65)
    elif bid == "b4_hooks":
        for k in range(4):
            add_wave(cur + 0.18 + k*0.28, tone(0.16, 2420, 2380, 26, 0.32), 0.58)
    elif bid == "b8_frame":
        add_wave(cur + 0.22, tone(0.12, 420, 180, 32, 0.34), 0.6)
        add_wave(cur + 0.58, tone(0.32, 3120, 3180, 10, 0.16), 0.45)
    elif bid == "b9_clock":
        for k in range(int((d - 0.15) / 0.125)):
            add_wave(cur + 0.08 + k*0.125, tone(0.05, 1950, None, 60, 0.2), 0.5)
    elif bid == "b10_trunk":
        add_wave(cur + d*0.43, tone(0.28, 120, 42, 14, 0.5), 0.85)
    elif bid == "b12_crowds":
        add_wave(cur + 0.05, tone(0.2, 160, 60, 22, 0.4), 0.72)
    elif bid == "b13_finale":
        add_wave(cur + sp*0.62, tone(0.18, 160, 58, 22, 0.42), 0.75)
        add_wave(cur + sp, tone(0.24, 880, 360, 14, 0.28), 0.62)
    elif bid == "s5_bang":
        add_wave(cur + 0.25, tone(0.75, 105, 32, 4.5, 0.62), 0.9)
    elif bid in ("s6_engineer", "s11_length"):
        add_wave(cur + 0.14, tone(0.07, 1900, None, 50, 0.26), 0.45)
    elif bid == "s8_dive":
        add_wave(cur + d*0.58, tone(0.22, 520, 1450, 16, 0.36), 0.75)
    elif bid == "s12_stats":
        for k in range(3):
            add_wave(cur + 0.12 + k*0.36, tone(0.28, 1046.5 + k*190, None, 10, 0.24), 0.55)
    elif bid == "s13_finale":
        add_wave(cur + sp, tone(0.32, 1046.5, None, 9, 0.25), 0.6)
    elif bid == "c1_myth":
        add_wave(cur + 0.36, tone(0.18, 170, 62, 20, 0.42), 0.72)
    elif bid in ("c2_truth", "c9_depth"):
        add_wave(cur + 0.15, tone(0.45, 220, 88, 7, 0.3), 0.58)
    elif bid == "c3_count":
        for k in range(5):
            add_wave(cur + k*0.22, tone(0.14, 880 + k*120, None, 22, 0.2), 0.45)
    elif bid in ("c4_ship", "c7_glow", "c12_1858"):
        add_wave(cur + 0.05, noise_burst(0.08, 0.22, 42), 0.62)
    elif bid == "c8_bounce":
        for k in range(5):
            add_wave(cur + 0.12 + k*0.36, tone(0.1, 1480, 1780, 32, 0.2), 0.48)
    elif bid == "c10_shark":
        add_wave(cur + d*0.66, tone(0.24, 130, 48, 12, 0.48), 0.8)
    elif bid == "c11_armor":
        for k in range(4):
            add_wave(cur + d*(0.50 + k*0.1), tone(0.12, 340 + k*90, 220, 24, 0.28), 0.55)
    elif bid == "c13_finale":
        add_wave(cur + sp, tone(0.36, 587.33, 880.0, 8, 0.26), 0.62)
    cur += d

sf.write(spec["outPath"], np.clip(buf, -0.98, 0.98), sr)
`;
  const specPath = outPath + ".spec.json";
  fs.writeFileSync(specPath, JSON.stringify({ totalDur, outPath, beats: beatCfg }));
  await execFileAsync(VENV_PY, ["-c", py, specPath], { maxBuffer: 4 * 1024 * 1024 });
  if (fs.existsSync(specPath)) fs.unlinkSync(specPath);
}

export async function renderEditorialLocal({
  packId,
  beats,
  voiceId,
  voice,
  music = "auto",
  sfx = true,
  outputsDir,
  customImages = {},
  crf = 17,
  tightTempo = null,
  loudnormTarget = -16,
  musicGain = 0.88,
  sfxGain = 1.0,
  outFileName = null,
}) {
  const pack = EDITORIAL_PACKS[packId] || EDITORIAL_PACKS.mona_tabloid;
  const workDir = path.join(outputsDir, `.ed-work-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`);
  fs.mkdirSync(workDir, { recursive: true });

  const inputBeats = Array.isArray(beats) && beats.length ? beats : pack.beats;
  const locked = resolveLockedVoice(voiceId || voice || pack.defaultVoiceId);
  const voiceSpec = locked.kokoroVoice;
  const musicStyle = music === "auto" ? pack.defaultMusic : music;

  try {
    const koDir = path.join(workDir, "ko");
    const synthRes = await synthesizeKokoroScenes(
      inputBeats.map((b) => ({
        text: String(b.text || "").trim() || " ",
        voice: voiceSpec,
        speed: locked.speed,
        lang: "en-us",
      })),
      koDir,
    );

    let cur = 0;
    const beatCfg = [], words = [], voInputs = [];
    const voDelay = tightTempo === true ? 0.03 : tightTempo === false ? 0.08 : locked.voDelay;
    const tailPad = tightTempo === true ? 0.11 : tightTempo === false ? 0.25 : locked.tailPad;
    for (let i = 0; i < inputBeats.length; i++) {
      const b = inputBeats[i], r = synthRes[i];
      const dur = Number(Math.max(Number(b.minDur) || 1.6, (r?.duration || 1.2) + voDelay + tailPad).toFixed(3));
      const localWords = (r?.words || []).map((w) => ({
        text: w.text, beatIdx: i,
        start: Number((cur + voDelay + w.start).toFixed(3)),
        end: Number((cur + voDelay + w.end).toFixed(3)),
      }));
      words.push(...localWords);
      if (r?.path) voInputs.push({ path: r.path, t: cur + voDelay });

      let split = 0;
      if (b.id === "b13_finale" || b.id === "s13_finale" || b.id === "c13_finale") {
        const kw = b.id === "b13_finale" ? "but" : b.id === "s13_finale" ? "all" : "just";
        const found = localWords.find((w) => w.text.toLowerCase().replace(/[^a-z]/g, "") === kw);
        split = found ? Number(Math.max(1.2, Math.min(dur - 1.5, found.start - cur)).toFixed(3)) : Number((dur * 0.42).toFixed(3));
      }
      beatCfg.push({ id: b.id, duration: dur, dark: Boolean(b.dark), credit: b.credit || "", split });
      cur = Number((cur + dur).toFixed(3));
    }
    const totalDur = cur;

    // Mix VO stem safely
    const voStem = path.join(workDir, "vo.wav");
    const voArgs = [], voFilters = [];
    voInputs.forEach((v, idx) => {
      voArgs.push("-i", v.path);
      const ms = Math.round(v.t * 1000);
      voFilters.push(`[${idx}:a]adelay=${ms}|${ms}[v${idx}]`);
    });
    const normI = Number.isFinite(Number(loudnormTarget)) ? Number(loudnormTarget) : -16;
    voFilters.push(`${voInputs.map((_, i) => `[v${i}]`).join("")}amix=inputs=${voInputs.length}:normalize=0,apad,atrim=0:${totalDur.toFixed(3)},loudnorm=I=${normI}:TP=-1.5:LRA=9[vo]`);
    await ff([...voArgs, "-filter_complex", voFilters.join(";"), "-map", "[vo]", voStem]);

    const bedWav = path.join(workDir, "bed.wav");
    await buildMusicWav(musicStyle, totalDur, bedWav);

    const sfxWav = path.join(workDir, "sfx.wav");
    if (sfx) await buildFoleyStem(pack.id, beatCfg, totalDur, sfxWav);
    else await buildMusicWav("none", totalDur, sfxWav);

    const masterWav = path.join(workDir, "master.wav");
    const mVol = Math.max(0, Math.min(2, Number(musicGain) || 0.88)).toFixed(2);
    const sVol = Math.max(0, Math.min(2, Number(sfxGain) || 1.0)).toFixed(2);
    await ff([
      "-i", voStem, "-i", bedWav, "-i", sfxWav,
      "-filter_complex",
      "[0:a]asplit=2[vo_sc][vo_mix];" +
      `[1:a][vo_sc]sidechaincompress=threshold=0.04:ratio=6:attack=18:release=240:makeup=1.0,volume=${mVol}[bed_d];` +
      `[2:a]volume=${sVol}[sfx_g];` +
      "[vo_mix][bed_d][sfx_g]amix=inputs=3:normalize=0,alimiter=limit=0.89:attack=5:release=60[out]",
      "-map", "[out]", "-ar", "48000", "-ac", "2", masterWav,
    ]);

    const imagePaths = {};
    for (const [key, fname] of Object.entries(pack.imageMap)) {
      const outCandidate = path.join(outputsDir, pack.mediaDir, fname);
      const repoCandidate = path.join(STUDIO, "assets", "editorial_media", pack.mediaDir, fname);
      if (customImages[key] && fs.existsSync(customImages[key])) imagePaths[key] = customImages[key];
      else if (fs.existsSync(outCandidate)) imagePaths[key] = outCandidate;
      else imagePaths[key] = repoCandidate;
    }

    const silentMp4 = path.join(workDir, "silent.mp4");
    const safeCrf = Math.max(12, Math.min(26, Number(crf) || 17));
    const payload = {
      templatePath: path.join(__dirname, pack.template),
      outPath: silentMp4,
      width: 1080, height: 1920, fps: 30, totalDur, crf: safeCrf,
      beats: beatCfg, words, imagePaths,
    };

    const renderRes = await new Promise((resolve, reject) => {
      const ch = execFile(VENV_PY, [PY_WORKER], { maxBuffer: 12 * 1024 * 1024, timeout: 240000 }, (err, out, stderr) => {
        if (err) reject(new Error(`Editorial render failed: ${(stderr || err.message).slice(-320)}`));
        else resolve(out.trim());
      });
      ch.stdin.write(JSON.stringify(payload));
      ch.stdin.end();
    });

    const outName = outFileName && /^[a-zA-Z0-9._-]+\.mp4$/.test(outFileName)
      ? outFileName
      : `ed-${pack.id.split("_")[0]}-${Date.now()}.mp4`;
    const outMp4 = path.join(outputsDir, outName);
    await ff([
      "-i", silentMp4, "-i", masterWav,
      "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart",
      outMp4,
    ]);
    const st = fs.statSync(outMp4);
    return { ok: true, file: outName, url: `/outputs/${outName}`, duration: totalDur, size: st.size, packId: pack.id, voiceId: locked.id, voiceLabel: locked.fullLabel, crf: safeCrf, worker: JSON.parse(renderRes || "{}") };
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}
