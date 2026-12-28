import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { FONTS, GRADES, contrastInk } from "./catalog.mjs";
import { downloadToCache } from "./media.mjs";
import { hasEdgeTts, hasKokoroTts, defaultVoiceForLanguage, defaultKokoroVoice, synthesizeEdgeScenes, synthesizeKokoroScenes, generateMusicBed, generateWhooshSfx, generatePopSfx, generateSlapSfx, generateTickBurstSfx } from "./audio.mjs";
import { analyzeSpeechFlow } from "./prosody.mjs";

const execFileAsync = promisify(execFile);

// Skip pitch-black/corrupt thumbnails automatically (mean luma < 8 on 0..255 scale)
async function isUsableImage(filePath) {
  try {
    const st = fs.statSync(filePath);
    if (st.size < 4096) return false;
    const { stderr } = await execFileAsync("ffmpeg", [
      "-i", filePath, "-vf", "scale=64:64,signalstats,metadata=print:file=-", "-frames:v", "1", "-f", "null", "-",
    ]);
    const m = /lavfi\.signalstats\.YAVG=([0-9.]+)/.exec(stderr || "");
    if (m && parseFloat(m[1]) < 8.0) return false;
    return true;
  } catch {
    return true;
  }
}
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VENV_PY = path.resolve(__dirname, "..", ".venv", "bin", "python");
const CINEMA_PY = path.join(__dirname, "render_cinema.py");
const CINEMA_HTML = path.join(__dirname, "cinema_template.html");

export function hasCinemaEngine() {
  return fs.existsSync(VENV_PY) && fs.existsSync(CINEMA_PY) && fs.existsSync(CINEMA_HTML);
}

async function runCinemaRenderer(payload) {
  const stdout = await new Promise((resolve, reject) => {
    const child = execFile(
      VENV_PY,
      [CINEMA_PY],
      { maxBuffer: 16 * 1024 * 1024, timeout: 300000 },
      (err, out, stderr) => {
        if (err) reject(new Error(`Cinema renderer failed: ${(stderr || err.message).slice(-400)}`));
        else resolve(out);
      },
    );
    child.stdin.write(JSON.stringify(payload));
    child.stdin.end();
  });
  return JSON.parse(stdout.trim().split("\n").pop());
}

function escXml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function wrapText(text, maxChars) {
  const words = String(text || "").replace(/\n/g, " \n ").split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const w of words) {
    if (w === "\n") {
      if (cur) lines.push(cur);
      cur = "";
      continue;
    }
    if (!cur) cur = w;
    else if ((cur + " " + w).length <= maxChars) cur += " " + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function hexToAss(hex, alpha = 0) {
  const clean = (hex || "#ffffff").replace("#", "").padEnd(6, "0");
  const r = clean.slice(0, 2);
  const g = clean.slice(2, 4);
  const b = clean.slice(4, 6);
  const a = Math.max(0, Math.min(255, alpha)).toString(16).padStart(2, "0").toUpperCase();
  return `&H${a}${b}${g}${r}`.toUpperCase();
}

function fmtAssTime(sec) {
  const s = Math.max(0, sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rs = Math.floor(s % 60);
  const cs = Math.floor((s - Math.floor(s)) * 100);
  return `${h}:${String(m).padStart(2, "0")}:${String(rs).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}

function escAssText(s) {
  return String(s || "").replace(/[{}]/g, "").replace(/\\/g, "/");
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function wrapSvg(width, height, inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${inner}</svg>`;
}

async function renderSvgLayerPng(svgString, workDir, name) {
  const svgPath = path.join(workDir, `${name}.svg`);
  const pngPath = path.join(workDir, `${name}.png`);
  fs.writeFileSync(svgPath, svgString, "utf-8");
  await execFileAsync("ffmpeg", ["-y", "-loglevel", "error", "-i", svgPath, "-frames:v", "1", "-pix_fmt", "rgba", pngPath]);
  return pngPath;
}

function buildParticlesSvg(width, height, accent, seed, count, scale = 1, kind = "bokeh") {
  const rng = mulberry32(seed);
  const defs = [
    `<radialGradient id="gAcc"><stop offset="0%" stop-color="${accent}" stop-opacity="0.78"/><stop offset="45%" stop-color="${accent}" stop-opacity="0.28"/><stop offset="100%" stop-color="${accent}" stop-opacity="0"/></radialGradient>`,
    `<radialGradient id="gWht"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.82"/><stop offset="45%" stop-color="#ffffff" stop-opacity="0.24"/><stop offset="100%" stop-color="#ffffff" stop-opacity="0"/></radialGradient>`,
  ];
  const shapes = [];
  const s = Math.min(width, height) / 540;
  for (let i = 0; i < count; i++) {
    const x = rng() * width;
    const y = rng() * height;
    const useAccent = rng() > 0.42;
    const fill = useAccent ? "url(#gAcc)" : "url(#gWht)";
    const solid = useAccent ? accent : "#ffffff";
    const r = (kind === "sparkle" ? 4 + rng() * 7 : 7 + rng() * 22) * s * scale;
    const op = (0.34 + rng() * 0.5).toFixed(2);

    if (i % 4 === 0) {
      const st = Math.max(5 * s, r * 0.72);
      const st2 = st * 0.24;
      const pts = [
        `${x},${y - st}`, `${x + st2},${y - st2}`, `${x + st},${y}`, `${x + st2},${y + st2}`,
        `${x},${y + st}`, `${x - st2},${y + st2}`, `${x - st},${y}`, `${x - st2},${y - st2}`,
      ].join(" ");
      for (const oy of [0, -height, height]) {
        if (y + oy + st >= 0 && y + oy - st <= height) {
          shapes.push(`<polygon points="${pts}" transform="translate(0,${oy})" fill="${solid}" opacity="${op}"/>`);
        }
      }
    } else if (i % 5 === 1) {
      const dotR = Math.max(2.6 * s, r * 0.2);
      shapes.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${dotR.toFixed(1)}" fill="${solid}" opacity="${op}"/>`);
    } else {
      for (const ox of [0, -width, width]) {
        for (const oy of [0, -height, height]) {
          if (x + ox + r >= 0 && x + ox - r <= width && y + oy + r >= 0 && y + oy - r <= height) {
            shapes.push(`<circle cx="${(x + ox).toFixed(1)}" cy="${(y + oy).toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" opacity="${op}"/>`);
          }
        }
      }
    }
  }
  return wrapSvg(width, height, `<defs>${defs.join("")}</defs>${shapes.join("")}`);
}

function buildCloudsSvg(width, height) {
  const s = Math.min(width, height) / 540;
  const cloud = (cx, cy, r) =>
    `<g fill="#ffffff" opacity="0.72">
      <circle cx="${cx}" cy="${cy}" r="${r}"/>
      <circle cx="${cx + r * 0.85}" cy="${cy - r * 0.2}" r="${r * 1.15}"/>
      <circle cx="${cx + r * 1.8}" cy="${cy}" r="${r * 0.9}"/>
      <rect x="${cx}" y="${cy}" width="${r * 1.8}" height="${r * 0.9}" rx="${r * 0.4}"/>
    </g>`;
  return wrapSvg(
    width,
    height,
    cloud(width * 0.12, height * 0.22, 24 * s) +
      cloud(width * 0.62, height * 0.30, 19 * s) +
      cloud(width * 0.36, height * 0.42, 16 * s),
  );
}

function buildAssSubtitles(scenes, look, width, height, xfadeDur, sceneWordTimings = null) {
  const styleName = look.captions || "pop";
  if (styleName === "none") return null;

  const font = FONTS[look.font]?.family || "Noto Sans";
  const fontSize = Math.round(Math.min(width, height) * (styleName === "one" ? 0.088 : 0.068));
  const marginV = Math.round(height * 0.13);
  const primary = ["pop", "outline", "one", "strip", "neon", "marker", "box"].includes(styleName)
    ? hexToAss("#ffffff")
    : hexToAss(contrastInk(look.color));
  const accent = hexToAss(look.accent || "#ffe14a");
  const outline = ["strip", "box"].includes(styleName) ? hexToAss("#0b0b0c", 45) : hexToAss("#0b0b0c", 0);
  const back = ["strip", "box"].includes(styleName) ? hexToAss("#0b0b0c", 70) : hexToAss("#000000", 180);
  const borderStyle = ["strip", "box"].includes(styleName) ? 3 : 1;
  const outlineWidth = ["strip", "box"].includes(styleName) ? 10 : Math.max(3, Math.round(fontSize * 0.09));

  const lines = [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Cap,${font},${fontSize},${primary},${accent},${outline},${back},1,0,0,0,100,100,0,0,${borderStyle},${outlineWidth},0,2,42,42,${marginV},1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];

  const chunkSize = styleName === "one" ? 1 : 4;
  let cursor = 0;
  for (let si = 0; si < scenes.length; si++) {
    const scene = scenes[si];
    const dur = Math.max(2, Number(scene.duration) || 4);
    const exactWords = sceneWordTimings?.[si];
    if (exactWords && exactWords.length) {
      // Exact millisecond WordBoundary sync from edge-tts!
      const voDelay = 0.16;
      for (let i = 0; i < exactWords.length; i += chunkSize) {
        const chunk = exactWords.slice(i, i + chunkSize);
        for (let k = 0; k < chunk.length; k++) {
          const wStart = cursor + voDelay + chunk[k].start;
          const nextStart = k < chunk.length - 1 ? chunk[k + 1].start : chunk[k].end + 0.12;
          const wEnd = cursor + voDelay + Math.max(chunk[k].end, nextStart);
          const rendered = chunk
            .map((w, idx) => {
              const clean = escAssText(String(w.text).toUpperCase());
              if (idx === k) {
                return `{\\c${accent}\\fscx128\\fscy128\\t(0,115,\\fscx104\\fscy104)}${clean}{\\fscx100\\fscy100\\c${primary}}`;
              }
              return clean;
            })
            .join(" ");
          const fx = k === 0 ? "\\fad(60,15)" : "";
          lines.push(`Dialogue: 0,${fmtAssTime(wStart)},${fmtAssTime(wEnd)},Cap,,0,0,0,,{${fx}}${rendered}`);
        }
      }
    } else {
      const words = String(scene.narration || "").trim().split(/\s+/).filter(Boolean);
      const speakStart = cursor + 0.14;
      const speakDur = Math.max(0.8, dur - 0.35);
      if (words.length) {
        const wordDur = speakDur / words.length;
        for (let i = 0; i < words.length; i += chunkSize) {
          const chunk = words.slice(i, i + chunkSize);
          for (let k = 0; k < chunk.length; k++) {
            const wStart = speakStart + (i + k) * wordDur;
            const wEnd = speakStart + Math.min(speakDur, (i + k + 1) * wordDur);
            const rendered = chunk
              .map((w, idx) => {
                const clean = escAssText(w.toUpperCase());
                if (idx === k) {
                  return `{\\c${accent}\\fscx128\\fscy128\\t(0,120,\\fscx104\\fscy104)}${clean}{\\fscx100\\fscy100\\c${primary}}`;
                }
                return clean;
              })
              .join(" ");
            const fx = k === 0 ? "\\fad(70,20)" : "";
            lines.push(`Dialogue: 0,${fmtAssTime(wStart)},${fmtAssTime(wEnd)},Cap,,0,0,0,,{${fx}}${rendered}`);
          }
        }
      }
    }
    cursor += dur - (si < scenes.length - 1 ? xfadeDur : 0);
  }
  return lines.join("\n");
}

function mascotParts(speaker, width, height) {
  const cx = width * 0.5;
  const baseY = height * 0.72;
  const s = Math.min(width, height) / 540;
  const isChip = speaker === "chip";

  const bg = wrapSvg(
    width,
    height,
    `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#5cc8ff"/><stop offset="70%" stop-color="#9be4ff"/><stop offset="100%" stop-color="#c9f2ff"/></linearGradient></defs>
    <rect x="0" y="0" width="${width}" height="${height}" fill="url(#sky)"/>
    <rect x="0" y="${baseY - 40 * s}" width="${width}" height="${height}" fill="#76d368"/>
    <circle cx="${width * 0.14}" cy="${baseY - 85 * s}" r="${95 * s}" fill="#3da34d"/>
    <rect x="${width * 0.12}" y="${baseY - 5 * s}" width="${22 * s}" height="${65 * s}" fill="#7a4e2d"/>
    <circle cx="${width * 0.88}" cy="${baseY - 95 * s}" r="${85 * s}" fill="#359444"/>
    <rect x="${width * 0.86}" y="${baseY - 15 * s}" width="${20 * s}" height="${70 * s}" fill="#7a4e2d"/>
    <ellipse cx="${cx}" cy="${baseY + 42 * s}" rx="${115 * s}" ry="${18 * s}" fill="#4fa642" opacity="0.58"/>
    <defs><linearGradient id="skyScrim" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0f172a" stop-opacity="0.34"/><stop offset="32%" stop-color="#0f172a" stop-opacity="0"/></linearGradient></defs>
    <rect width="${width}" height="${height}" fill="url(#skyScrim)"/>`,
  );

  if (isChip) {
    const body = wrapSvg(
      width,
      height,
      `<line x1="${cx}" y1="${baseY - 265 * s}" x2="${cx}" y2="${baseY - 220 * s}" stroke="#334155" stroke-width="${8 * s}" stroke-linecap="round"/>
      <circle cx="${cx}" cy="${baseY - 270 * s}" r="${14 * s}" fill="#ff9f1c"/>
      <rect x="${cx - 78 * s}" y="${baseY - 225 * s}" width="${156 * s}" height="${125 * s}" rx="${28 * s}" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="${4 * s}"/>
      <rect x="${cx - 60 * s}" y="${baseY - 205 * s}" width="${120 * s}" height="${85 * s}" rx="${14 * s}" fill="#1e293b"/>
      <circle cx="${cx - 26 * s}" cy="${baseY - 168 * s}" r="${14 * s}" fill="#38bdf8"/>
      <circle cx="${cx + 26 * s}" cy="${baseY - 168 * s}" r="${14 * s}" fill="#38bdf8"/>
      <rect x="${cx - 18 * s}" y="${baseY - 138 * s}" width="${36 * s}" height="${8 * s}" rx="${4 * s}" fill="#38bdf8"/>
      <rect x="${cx - 62 * s}" y="${baseY - 92 * s}" width="${124 * s}" height="${96 * s}" rx="${22 * s}" fill="#e2e8f0" stroke="#cbd5e1" stroke-width="${4 * s}"/>
      <circle cx="${cx - 26 * s}" cy="${baseY - 46 * s}" r="${9 * s}" fill="#ef4444"/>
      <circle cx="${cx}" cy="${baseY - 46 * s}" r="${9 * s}" fill="#facc15"/>
      <circle cx="${cx + 26 * s}" cy="${baseY - 46 * s}" r="${9 * s}" fill="#22c55e"/>
      <rect x="${cx - 98 * s}" y="${baseY - 76 * s}" width="${32 * s}" height="${16 * s}" rx="${8 * s}" fill="#94a3b8"/>
      <circle cx="${cx - 102 * s}" cy="${baseY - 68 * s}" r="${16 * s}" fill="#f97316"/>
      <rect x="${cx + 66 * s}" y="${baseY - 76 * s}" width="${32 * s}" height="${16 * s}" rx="${8 * s}" fill="#94a3b8"/>
      <circle cx="${cx + 102 * s}" cy="${baseY - 68 * s}" r="${16 * s}" fill="#f97316"/>
      <rect x="${cx - 42 * s}" y="${baseY + 4 * s}" width="${24 * s}" height="${34 * s}" rx="${10 * s}" fill="#64748b"/>
      <rect x="${cx + 18 * s}" y="${baseY + 4 * s}" width="${24 * s}" height="${34 * s}" rx="${10 * s}" fill="#64748b"/>`,
    );
    const mouth = wrapSvg(width, height, `<rect x="${cx - 22 * s}" y="${baseY - 144 * s}" width="${44 * s}" height="${18 * s}" rx="${8 * s}" fill="#7dd3fc"/>`);
    const blink = wrapSvg(
      width,
      height,
      `<rect x="${cx - 42 * s}" y="${baseY - 183 * s}" width="${32 * s}" height="${30 * s}" fill="#1e293b"/>
       <rect x="${cx + 10 * s}" y="${baseY - 183 * s}" width="${32 * s}" height="${30 * s}" fill="#1e293b"/>
       <rect x="${cx - 38 * s}" y="${baseY - 170 * s}" width="${24 * s}" height="${5 * s}" rx="2" fill="#38bdf8"/>
       <rect x="${cx + 14 * s}" y="${baseY - 170 * s}" width="${24 * s}" height="${5 * s}" rx="2" fill="#38bdf8"/>`,
    );
    return { bg, body, mouth, blink };
  }

  const body = wrapSvg(
    width,
    height,
    `<rect x="${cx - 56 * s}" y="${baseY - 235 * s}" width="${32 * s}" height="${58 * s}" rx="${16 * s}" fill="#ec4899"/>
    <rect x="${cx + 24 * s}" y="${baseY - 235 * s}" width="${32 * s}" height="${58 * s}" rx="${16 * s}" fill="#ec4899"/>
    <rect x="${cx - 92 * s}" y="${baseY - 208 * s}" width="${184 * s}" height="${228 * s}" rx="${92 * s}" fill="#f43f8e"/>
    <ellipse cx="${cx}" cy="${baseY - 56 * s}" rx="${54 * s}" ry="${46 * s}" fill="#fbcfe8"/>
    <rect x="${cx - 122 * s}" y="${baseY - 122 * s}" width="${36 * s}" height="${22 * s}" rx="${11 * s}" fill="#ec4899"/>
    <rect x="${cx + 86 * s}" y="${baseY - 122 * s}" width="${36 * s}" height="${22 * s}" rx="${11 * s}" fill="#ec4899"/>
    <circle cx="${cx - 28 * s}" cy="${baseY - 148 * s}" r="${22 * s}" fill="#ffffff"/>
    <circle cx="${cx + 28 * s}" cy="${baseY - 148 * s}" r="${22 * s}" fill="#ffffff"/>
    <circle cx="${cx - 24 * s}" cy="${baseY - 148 * s}" r="${9 * s}" fill="#111827"/>
    <circle cx="${cx + 24 * s}" cy="${baseY - 148 * s}" r="${9 * s}" fill="#111827"/>
    <ellipse cx="${cx}" cy="${baseY - 114 * s}" rx="${16 * s}" ry="${6 * s}" fill="#500724"/>
    <ellipse cx="${cx - 42 * s}" cy="${baseY + 26 * s}" rx="${28 * s}" ry="${18 * s}" fill="#6b21a8"/>
    <ellipse cx="${cx + 42 * s}" cy="${baseY + 26 * s}" rx="${28 * s}" ry="${18 * s}" fill="#6b21a8"/>`,
  );
  const mouth = wrapSvg(width, height, `<ellipse cx="${cx}" cy="${baseY - 113 * s}" rx="${19 * s}" ry="${14 * s}" fill="#500724"/><ellipse cx="${cx}" cy="${baseY - 107 * s}" rx="${10 * s}" ry="${5 * s}" fill="#fb7185"/>`);
  const blink = wrapSvg(
    width,
    height,
    `<circle cx="${cx - 28 * s}" cy="${baseY - 148 * s}" r="${23 * s}" fill="#f43f8e"/>
     <circle cx="${cx + 28 * s}" cy="${baseY - 148 * s}" r="${23 * s}" fill="#f43f8e"/>
     <line x1="${cx - 42 * s}" y1="${baseY - 148 * s}" x2="${cx - 14 * s}" y2="${baseY - 148 * s}" stroke="#500724" stroke-width="${5 * s}" stroke-linecap="round"/>
     <line x1="${cx + 14 * s}" y1="${baseY - 148 * s}" x2="${cx + 42 * s}" y2="${baseY - 148 * s}" stroke="#500724" stroke-width="${5 * s}" stroke-linecap="round"/>`,
  );
  return { bg, body, mouth, blink };
}

function buildStaticBaseSvg({ scene, look, width, height, hasBgMedia }) {
  const bg = look.color || "#3b1cf0";
  const accent = look.accent || "#ffe14a";
  const ink = contrastInk(bg);
  const font = FONTS[look.font]?.family || "Noto Sans";
  const s = Math.min(width, height) / 540;
  const parts = [];

  if (!hasBgMedia) {
    if (scene.shot === "map") {
      parts.push(`<rect width="${width}" height="${height}" fill="#141e2b"/>`);
      for (let gx = 0; gx < width; gx += Math.round(48 * s)) {
        parts.push(`<line x1="${gx}" y1="0" x2="${gx}" y2="${height}" stroke="#253447" stroke-width="1"/>`);
      }
      for (let gy = 0; gy < height; gy += Math.round(48 * s)) {
        parts.push(`<line x1="0" y1="${gy}" x2="${width}" y2="${gy}" stroke="#253447" stroke-width="1"/>`);
      }
      parts.push(`<path d="M ${width * 0.14} ${height * 0.65} Q ${width * 0.48} ${height * 0.34} ${width * 0.84} ${height * 0.54}" fill="none" stroke="${accent}" stroke-width="${5 * s}" stroke-dasharray="${11 * s},${8 * s}" opacity="0.85"/>`);
      parts.push(`<circle cx="${width * 0.14}" cy="${height * 0.65}" r="${8 * s}" fill="${accent}"/>`);
      parts.push(`<circle cx="${width * 0.84}" cy="${height * 0.54}" r="${8 * s}" fill="${accent}"/>`);
    } else if (scene.shot === "half") {
      parts.push(`<rect x="0" y="0" width="${width}" height="${Math.round(height * 0.52)}" fill="${bg}"/>`);
      parts.push(`<rect x="0" y="${Math.round(height * 0.52)}" width="${width}" height="${Math.round(height * 0.48)}" fill="#1e293b"/>`);
    } else {
      parts.push(`<rect width="${width}" height="${height}" fill="${bg}"/>`);
      parts.push(`<defs><radialGradient id="cardGlow" cx="75%" cy="22%" r="65%"><stop offset="0%" stop-color="${accent}" stop-opacity="0.22"/><stop offset="100%" stop-color="${accent}" stop-opacity="0"/></radialGradient></defs>`);
      parts.push(`<rect width="${width}" height="${height}" fill="url(#cardGlow)"/>`);
    }
  } else {
    parts.push(`<defs><linearGradient id="topScrim" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#000000" stop-opacity="0.62"/><stop offset="38%" stop-color="#000000" stop-opacity="0.0"/><stop offset="72%" stop-color="#000000" stop-opacity="0.0"/><stop offset="100%" stop-color="#000000" stop-opacity="0.68"/></linearGradient></defs>`);
    parts.push(`<rect width="${width}" height="${height}" fill="url(#topScrim)"/>`);
  }

  if (!hasBgMedia && scene.shot === "title" && scene.headline) {
    const wm = escXml((scene.headline.split(/\s+/)[0] || "").slice(0, 10));
    const wmSize = Math.min(165, Math.round(560 / Math.max(4, wm.length))) * s;
    parts.push(`<text x="${width / 2}" y="${height * 0.31}" font-family="${font}" font-weight="800" font-size="${wmSize}" fill="${ink}" opacity="0.07" text-anchor="middle">${wm}</text>`);
  }

  return wrapSvg(width, height, parts.join("\n"));
}

async function buildAnimatedLayers({ scene, look, width, height, hasBgMedia, isMascot, showAiTag, mode, workDir, idx }) {
  const bg = look.color || "#3b1cf0";
  const accent = look.accent || "#ffe14a";
  const ink = contrastInk(bg);
  const font = FONTS[look.font]?.family || "Noto Sans";
  const s = Math.min(width, height) / 540;
  const pad = Math.round(42 * s);
  const layers = [];

  if (hasBgMedia && scene.shot === "card") {
    const fx = Math.round(52 * s);
    const fy = Math.round(height * 0.24);
    const fw = width - fx * 2;
    const fh = Math.round(height * 0.46);
    const svg = wrapSvg(width, height, `<rect x="${fx}" y="${fy}" width="${fw}" height="${fh}" rx="${12 * s}" fill="none" stroke="#ffffff" stroke-width="${14 * s}"/>`);
    layers.push({ png: await renderSvgLayerPng(svg, workDir, `s${idx}-frame`), delay: 0.1, anim: "slideUp", dist: 28 * s });
  }

  const headline = scene.headline || "";
  const isCenterCard = !hasBgMedia && ["title", "number", "quote"].includes(scene.shot);
  const headColor = hasBgMedia || scene.shot === "map" || isMascot ? "#ffffff" : ink;
  if (headline) {
    const maxChars = isCenterCard ? (scene.shot === "number" ? 8 : 13) : 20;
    const hLines = wrapText(headline, maxChars).slice(0, 3);
    const longest = Math.max(1, ...hLines.map((l) => l.length));
    const usableW = width - pad * 2;
    const fitCap = Math.floor(usableW / (longest * 0.58 * s));
    const baseSize = isCenterCard ? (scene.shot === "number" ? 132 : Math.min(62, fitCap)) : Math.min(44, fitCap);
    const fSize = Math.max(26, baseSize) * s;
    const startY = isCenterCard ? height * 0.36 : Math.round(92 * s);

    const hParts = hLines.map((ln, i) => {
      const y = startY + i * fSize * 1.12;
      const x = isCenterCard ? width / 2 : pad;
      const anchor = isCenterCard ? "middle" : "start";
      const fill = scene.shot === "number" ? accent : headColor;
      return `<text x="${x}" y="${y}" font-family="${font}" font-weight="800" font-size="${fSize}" fill="${fill}" text-anchor="${anchor}">${escXml(ln)}</text>`;
    });
    layers.push({ png: await renderSvgLayerPng(wrapSvg(width, height, hParts.join("\n")), workDir, `s${idx}-head`), delay: 0.06, anim: "slideUp", dist: 56 * s });

    if (scene.subtext) {
      const sy = startY + hLines.length * fSize * 1.12 + 12 * s;
      const subLines = wrapText(scene.subtext, 28).slice(0, 2);
      const subParts = subLines.map(
        (ln, i) => `<text x="${isCenterCard ? width / 2 : pad}" y="${sy + i * 28 * s}" font-family="${font}" font-weight="600" font-size="${22 * s}" fill="${headColor}" opacity="0.92" text-anchor="${isCenterCard ? "middle" : "start"}">${escXml(ln)}</text>`,
      );
      layers.push({ png: await renderSvgLayerPng(wrapSvg(width, height, subParts.join("\n")), workDir, `s${idx}-sub`), delay: 0.28, anim: "slideUp", dist: 34 * s });
    }
  }

  if (["list", "steps", "half"].includes(scene.shot) && scene.items?.length) {
    const boxY0 = scene.shot === "half" ? Math.round(165 * s) : Math.round(height * 0.28);
    const cardFill = scene.shot === "steps" ? "#ffffff" : ink === "#ffffff" ? "#ffffff" : "#0f172a";
    const cardText = scene.shot === "steps" ? "#0f172a" : ink === "#ffffff" ? "#0f172a" : "#ffffff";
    for (let k = 0; k < Math.min(4, scene.items.length); k++) {
      const item = scene.items[k];
      const y = boxY0 + k * (scene.shot === "steps" ? 104 * s : 76 * s);
      const parts = [
        `<rect x="${pad}" y="${y}" width="${width - pad * 2}" height="${58 * s}" rx="${12 * s}" fill="${cardFill}" opacity="0.96"/>`,
        `<rect x="${pad + 14 * s}" y="${y + 12 * s}" width="${34 * s}" height="${34 * s}" rx="${8 * s}" fill="${accent}"/>`,
        `<text x="${pad + 31 * s}" y="${y + 36 * s}" font-family="${font}" font-weight="800" font-size="${20 * s}" fill="${contrastInk(accent)}" text-anchor="middle">${k + 1}</text>`,
        `<text x="${pad + 62 * s}" y="${y + 36 * s}" font-family="${font}" font-weight="700" font-size="${21 * s}" fill="${cardText}">${escXml(item.slice(0, 32))}</text>`,
      ];
      if (scene.shot === "steps" && k < scene.items.length - 1) {
        parts.push(`<text x="${pad + 31 * s}" y="${y + 89 * s}" font-family="${font}" font-weight="800" font-size="${24 * s}" fill="${headColor}" text-anchor="middle">↓</text>`);
      }
      layers.push({ png: await renderSvgLayerPng(wrapSvg(width, height, parts.join("\n")), workDir, `s${idx}-it${k}`), delay: 0.3 + k * 0.34, anim: "slideLeft", dist: 180 * s });
    }
  }

  if (scene.shot === "labels" && scene.labels?.length) {
    for (let k = 0; k < Math.min(3, scene.labels.length); k++) {
      const lbl = scene.labels[k];
      const ly = Math.round(height * (0.34 + k * 0.14));
      const lx = k % 2 === 0 ? Math.round(width * 0.14) : Math.round(width * 0.44);
      const pw = Math.min(width * 0.52, Math.max(120 * s, lbl.length * 14 * s + 36 * s));
      const parts = [
        `<rect x="${lx}" y="${ly}" width="${pw}" height="${42 * s}" rx="${10 * s}" fill="${bg}" opacity="0.94"/>`,
        `<text x="${lx + pw / 2}" y="${ly + 27 * s}" font-family="${font}" font-weight="700" font-size="${19 * s}" fill="${ink}" text-anchor="middle">${escXml(lbl)}</text>`,
      ];
      layers.push({ png: await renderSvgLayerPng(wrapSvg(width, height, parts.join("\n")), workDir, `s${idx}-lbl${k}`), delay: 0.28 + k * 0.36, anim: "bobSlide", dist: 42 * s, phase: k * 1.4 });
    }
  }

  if (scene.shot === "map") {
    const rOuter = Math.round(32 * s);
    const pinSvg = wrapSvg(rOuter * 2, rOuter * 2, `<circle cx="${rOuter}" cy="${rOuter}" r="${rOuter}" fill="${accent}" opacity="0.3"/><circle cx="${rOuter}" cy="${rOuter}" r="${rOuter * 0.38}" fill="${accent}"/>`);
    layers.push({ png: await renderSvgLayerPng(pinSvg, workDir, `s${idx}-pin`), delay: 0, anim: "mapPin", pinR: rOuter });
  }

  if (!hasBgMedia && !isMascot && mode === "real" && ["close", "medium", "side", "corner", "half", "split", "wide"].includes(scene.shot)) {
    const py = scene.shot === "half" ? height * 0.66 : height * 0.56;
    const svg = wrapSvg(
      width,
      height,
      `<rect x="${pad}" y="${py}" width="${width - pad * 2}" height="${88 * s}" rx="${14 * s}" fill="#0f172a" opacity="0.72"/>
      <text x="${width / 2}" y="${py + 38 * s}" font-family="${font}" font-weight="700" font-size="${18 * s}" fill="#ffffff" text-anchor="middle">Talking Avatar Slot (${escXml(scene.shot)})</text>
      <text x="${width / 2}" y="${py + 64 * s}" font-family="${font}" font-size="${14 * s}" fill="#cbd5e1" text-anchor="middle">Connect Runway API or upload clip to fill</text>`,
    );
    layers.push({ png: await renderSvgLayerPng(svg, workDir, `s${idx}-av`), delay: 0.2, anim: "slideUp", dist: 24 * s });
  }

  const hud = [];
  if (showAiTag) {
    const bw = 112 * s;
    hud.push(`<rect x="${width - bw - 18 * s}" y="${18 * s}" width="${bw}" height="${26 * s}" rx="${6 * s}" fill="#000000" opacity="0.58"/>`);
    hud.push(`<text x="${width - bw / 2 - 18 * s}" y="${36 * s}" font-family="${font}" font-size="${12 * s}" fill="#ffffff" text-anchor="middle">AI-generated</text>`);
  }
  if (scene.credit) {
    hud.push(`<text x="${18 * s}" y="${height - 16 * s}" font-family="${font}" font-size="${12 * s}" fill="#ffffff" opacity="0.78">${escXml(scene.credit.slice(0, 62))}</text>`);
  }
  if (hud.length) {
    layers.push({ png: await renderSvgLayerPng(wrapSvg(width, height, hud.join("\n")), workDir, `s${idx}-hud`), delay: 0, anim: "static" });
  }
  return layers;
}

function pickTransition(cuts, idx) {
  const pool = {
    smooth: ["fade", "dissolve"],
    slides: ["smoothleft", "smoothup", "smoothright"],
    punchy: ["slideleft", "circleopen", "zoomin"],
    shapes: ["circleopen", "wipeleft", "wiperight"],
    blocks: ["wipeleft", "wipedown", "slideup"],
    mixed: ["smoothleft", "circleopen", "fade", "smoothup", "wipeleft"],
  };
  const arr = pool[cuts] || pool.mixed;
  return arr[idx % arr.length];
}

export async function renderReelMp4({
  scenes,
  look,
  shape = "tall",
  quality = "preview",
  mode = "none",
  language = "en",
  engine = "cinema",
  audioUrl = "",
  exactWords = null,
  autoVoice = "kokoro",
  voiceId = "",
  voiceSpeed = null,
  targetWpm = 158,
  music = "auto",
  sfx = true,
  showAiTag = true,
  particles = true,
  fx = null,
  capture = null,
  crf = null,
  qa = true,
  outputsDir,
}) {
  const t0 = Date.now();
  const isWide = shape === "wide";
  const width = isWide ? (quality === "hd" ? 1280 : 960) : (quality === "hd" ? 1080 : 540);
  const height = isWide ? (quality === "hd" ? 720 : 540) : (quality === "hd" ? 1920 : 960);
  const fps = 30;
  const gradeEq = GRADES[look.finish]?.eq || GRADES.clean.eq;
  const useCinema = engine === "cinema" && hasCinemaEngine();
  const useXfade = scenes.length > 1 && look.cuts !== "straight";
  const xfadeDur = useXfade ? (useCinema ? 0.48 : 0.38) : 0;

  fs.mkdirSync(outputsDir, { recursive: true });
  const cacheDir = path.join(outputsDir, "cache");
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "reel-studio-v2-"));
  const segmentPaths = [];
  const workScenes = scenes.map((s) => ({ ...s }));

  try {
    // Free neural per-scene voiceover + Speech Flow rhythm (Kokoro local preferred for EN, Edge-TTS for HI/fallback!)
    let voiceClips = [];
    let sceneWordTimings = null;
    let voiceEngineUsed = "none";
    const wantsKokoro = !audioUrl && autoVoice === "kokoro" && hasKokoroTts() && language !== "hi";
    const wantsEdge = !audioUrl && !wantsKokoro && autoVoice !== "none" && hasEdgeTts();

    if (wantsKokoro) {
      try {
        const koPayload = workScenes.map((sc, i) => {
          const flow = analyzeSpeechFlow(sc.narration || "", {
            sceneIdx: i,
            totalScenes: workScenes.length,
            shot: sc.shot,
            targetWpm: Number(targetWpm) || 158,
          });
          const v = (mode === "animated" && sc.speaker === "chip")
            ? defaultKokoroVoice("chip")
            : (voiceId && !voiceId.includes("Neural") ? voiceId : defaultKokoroVoice(sc.speaker));
          return { text: sc.narration || "", voice: v, speed: Number(voiceSpeed) || undefined, clauses: flow.clauses };
        });
        voiceClips = await synthesizeKokoroScenes(koPayload, path.join(workDir, "vo"));
        sceneWordTimings = voiceClips.map((v) => v.words || []);
        voiceEngineUsed = "kokoro-rhythm";
        for (let i = 0; i < workScenes.length; i++) {
          const vd = voiceClips[i]?.duration || 0;
          if (vd > 0) {
            const needed = Math.ceil((vd + 0.55 + (i < workScenes.length - 1 ? xfadeDur : 0.25)) * 10) / 10;
            workScenes[i].duration = Math.max(Number(workScenes[i].duration) || 3, needed);
          }
        }
      } catch (e) {
        console.warn("[kokoro fallback]", e?.message || e);
        voiceClips = [];
        sceneWordTimings = null;
      }
    }
    if (!voiceClips.length && wantsEdge || (!audioUrl && autoVoice === "kokoro" && !voiceClips.length && hasEdgeTts())) {
      try {
        const ttsItems = workScenes.map((sc) => ({
          text: sc.narration || "",
          voice: (mode === "animated" && sc.speaker === "chip")
            ? defaultVoiceForLanguage(language, "chip")
            : (voiceId && voiceId.includes("Neural") ? voiceId : defaultVoiceForLanguage(language, sc.speaker)),
        }));
        voiceClips = await synthesizeEdgeScenes(ttsItems, path.join(workDir, "vo"));
        sceneWordTimings = voiceClips.map((v) => v.words || []);
        voiceEngineUsed = "edge-tts";
        for (let i = 0; i < workScenes.length; i++) {
          const vd = voiceClips[i]?.duration || 0;
          if (vd > 0) {
            const needed = Math.ceil((vd + 0.55 + (i < workScenes.length - 1 ? xfadeDur : 0.25)) * 10) / 10;
            workScenes[i].duration = Math.max(Number(workScenes[i].duration) || 3, needed);
          }
        }
      } catch (e) {
        console.warn("[edge-tts fallback]", e?.message || e);
        voiceClips = [];
        sceneWordTimings = null;
      }
    }

    // ---------- CINEMA HTML/CSS/CANVAS ENGINE (Playwright Chromium 30fps) ----------
    if (useCinema) {
      const sceneStarts = [];
      let cur = 0;
      for (let i = 0; i < workScenes.length; i++) {
        const dur = Math.max(2, Number(workScenes[i].duration) || 4);
        sceneStarts.push(cur);
        cur += dur - (i < workScenes.length - 1 ? xfadeDur : 0);
      }
      const totalDur = cur;

      // Flatten exact word timings onto global timeline
      let globalExactWords = null;
      if (Array.isArray(exactWords) && exactWords.length) {
        globalExactWords = exactWords;
      } else if (sceneWordTimings) {
        globalExactWords = [];
        for (let i = 0; i < sceneWordTimings.length; i++) {
          for (const w of sceneWordTimings[i] || []) {
            globalExactWords.push({ text: w.text, start: sceneStarts[i] + 0.16 + w.start, end: sceneStarts[i] + 0.16 + w.end });
          }
        }
      }

      const cinemaScenes = [];
      for (const sc of workScenes) {
        let localImagePath = "";
        if (sc.imageUrl) {
          try {
            const p = await downloadToCache(sc.imageUrl, cacheDir, outputsDir);
            if (await isUsableImage(p)) localImagePath = p;
          } catch { localImagePath = ""; }
        }
        const localExtraPaths = [];
        for (const eu of sc.extraImages || []) {
          try {
            const p = await downloadToCache(eu, cacheDir, outputsDir);
            if (await isUsableImage(p)) localExtraPaths.push(p);
          } catch { /* skip */ }
        }
        cinemaScenes.push({ ...sc, localImagePath, localExtraPaths });
      }

      const videoOnlyPath = path.join(workDir, "cinema-video.mp4");
      const cinMeta = await runCinemaRenderer({
        templatePath: CINEMA_HTML,
        width,
        height,
        fps,
        scenes: cinemaScenes,
        look,
        mode,
        showAiTag,
        particles,
        fx,
        capture: capture || (quality === "hd" ? "png" : "jpeg"),
        crf: Number(crf) || (width >= 720 ? 17 : 20),
        qa,
        exactWords: globalExactWords,
        outPath: videoOnlyPath,
      });

      // Mix voice + sidechain-ducked music + micro-SFX (whoosh, pop, slap, counter tick)
      let localAudio = null;
      if (audioUrl) {
        try { localAudio = await downloadToCache(audioUrl, cacheDir, outputsDir); } catch { localAudio = null; }
      }
      const musicMood = music === "auto"
        ? (["fun", "loud", "playful"].includes(look.group)
          ? "upbeat"
          : ["film", "trailer", "noir"].includes(look.group) || ["trailer", "noir"].includes((look.name || "").toLowerCase())
            ? "tension"
            : ["elegant", "calm"].includes(look.group)
              ? "lofi"
              : "ambient")
        : music;
      const musicPath = musicMood !== "none" ? await generateMusicBed(musicMood, totalDur, workDir) : null;
      const whooshPath = sfx && useXfade && workScenes.length > 1 ? await generateWhooshSfx(workDir) : null;
      const popPath = sfx ? await generatePopSfx(workDir) : null;
      const slapPath = sfx ? await generateSlapSfx(workDir) : null;
      const tickPath = sfx && workScenes.some((s) => s.shot === "number") ? await generateTickBurstSfx(workDir) : null;

      const finalInputs = ["-i", videoOnlyPath];
      const finalFc = [];
      let nextAIn = 1;
      let hasVoice = false;
      const mixTags = [];

      if (localAudio) {
        finalInputs.push("-i", localAudio);
        finalFc.push(`[${nextAIn}:a]apad,aformat=sample_rates=48000:channel_layouts=stereo,volume=1.18[vo_raw]`);
        hasVoice = true;
        nextAIn++;
      } else if (voiceClips.some((v) => v.ok && v.path)) {
        const voTags = [];
        for (let i = 0; i < voiceClips.length; i++) {
          const v = voiceClips[i];
          if (!v.ok || !v.path) continue;
          finalInputs.push("-i", v.path);
          const dMs = Math.round((sceneStarts[i] + 0.16) * 1000);
          finalFc.push(`[${nextAIn}:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=${dMs}|${dMs},volume=1.18[vo${i}]`);
          voTags.push(`[vo${i}]`);
          nextAIn++;
        }
        finalFc.push(voTags.length === 1 ? `${voTags[0]}apad[vo_raw]` : `${voTags.join("")}amix=inputs=${voTags.length}:normalize=0:dropout_transition=0,apad[vo_raw]`);
        hasVoice = true;
      }

      if (hasVoice && musicPath) {
        // Real sidechain ducking: music gently dips whenever narrator speaks!
        finalFc.push(`[vo_raw]asplit=2[vo_main][vo_sc]`);
        finalInputs.push("-i", musicPath);
        finalFc.push(
          `[${nextAIn}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=0.82[mus_in]`,
          `[mus_in][vo_sc]sidechaincompress=threshold=0.04:ratio=4.5:attack=40:release=320[mus_duck]`,
        );
        mixTags.push("[vo_main]", "[mus_duck]");
        nextAIn++;
      } else {
        if (hasVoice) mixTags.push("[vo_raw]");
        if (musicPath) {
          finalInputs.push("-i", musicPath);
          finalFc.push(`[${nextAIn}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=1.0[mus]`);
          mixTags.push("[mus]");
          nextAIn++;
        }
      }

      const sfxTags = [];
      const addSfx = (filePath, delaySec, vol) => {
        if (!filePath) return;
        finalInputs.push("-i", filePath);
        const dMs = Math.max(0, Math.round(delaySec * 1000));
        const tag = `sf${nextAIn}`;
        finalFc.push(`[${nextAIn}:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=${dMs}|${dMs},volume=${vol}[${tag}]`);
        sfxTags.push(`[${tag}]`);
        nextAIn++;
      };

      if (whooshPath) {
        for (let i = 1; i < sceneStarts.length; i++) addSfx(whooshPath, sceneStarts[i] - 0.14, 0.78);
      }
      if (sfx) {
        workScenes.forEach((sc, i) => {
          const st = sceneStarts[i];
          if (sc.shot === "number" && tickPath) addSfx(tickPath, st + 0.12, 0.42);
          if (sc.shot === "card" && slapPath) addSfx(slapPath, st + 0.24, 0.65);
          if (sc.shot === "stack" && slapPath) {
            [0.24, 0.58, 0.92].forEach((off) => addSfx(slapPath, st + off, 0.52));
          }
          if (sc.shot === "labels" && popPath) {
            (sc.labels || []).slice(0, 3).forEach((_, k) => addSfx(popPath, st + 0.48 + k * 0.38, 0.45));
          }
          if (["steps", "list"].includes(sc.shot) && popPath) {
            (sc.items || []).slice(0, 4).forEach((_, k) => addSfx(popPath, st + 0.32 + k * 0.34, 0.36));
          }
        });
      }
      if (sfxTags.length === 1) mixTags.push(sfxTags[0]);
      else if (sfxTags.length > 1) {
        finalFc.push(`${sfxTags.join("")}amix=inputs=${sfxTags.length}:normalize=0:dropout_transition=0[sfx_all]`);
        mixTags.push("[sfx_all]");
      }

      const audioMap = [];
      if (!mixTags.length) {
        finalInputs.push("-f", "lavfi", "-t", String(totalDur), "-i", "anullsrc=channel_layout=stereo:sample_rate=48000");
        audioMap.push("-map", `${nextAIn}:a:0`);
      } else if (mixTags.length === 1) {
        finalFc.push(`${mixTags[0]}alimiter=limit=0.95[finala]`);
        audioMap.push("-map", "[finala]");
      } else {
        finalFc.push(`${mixTags.join("")}amix=inputs=${mixTags.length}:normalize=0:dropout_transition=0,alimiter=limit=0.95[finala]`);
        audioMap.push("-map", "[finala]");
      }

      const outName = `reel-${Date.now()}.mp4`;
      const outPath = path.join(outputsDir, outName);
      const args = ["-y", "-loglevel", "error", ...finalInputs];
      if (finalFc.length) args.push("-filter_complex", finalFc.join(";"));
      args.push("-map", "0:v:0", ...audioMap, "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-t", String(totalDur.toFixed(2)), "-movflags", "+faststart", "-metadata", "comment=Generated locally with Reel Studio Cinema v5 (modular)", outPath);
      await execFileAsync("ffmpeg", args);
      const stat = fs.statSync(outPath);
      return {
        file: outName,
        url: `/outputs/${outName}`,
        size: stat.size,
        duration: Math.round(totalDur * 10) / 10,
        width,
        height,
        sceneCount: workScenes.length,
        engine: "cinema",
        voiceEngine: voiceEngineUsed,
        workers: cinMeta.workers || 1,
        capture: cinMeta.capture || "png",
        crf: cinMeta.crf || 17,
        qa: cinMeta.qa || null,
        voiceSynced: Boolean(globalExactWords?.length),
        musicMood,
        sidechainDucking: Boolean(hasVoice && musicPath),
        sfxCount: sfxTags.length,
        renderMs: Date.now() - t0,
      };
    }
    let partBackPng = null;
    let partFrontPng = null;
    let cloudsPng = null;
    if (particles !== false) {
      const pKind = ["playful", "fun", "party", "candy"].includes(look.group) ? "sparkle" : "bokeh";
      partBackPng = await renderSvgLayerPng(buildParticlesSvg(width, height, look.accent || "#ffe14a", 101, 24, 1.2, pKind), workDir, "part-a");
      partFrontPng = await renderSvgLayerPng(buildParticlesSvg(width, height, "#ffffff", 707, 20, 0.78, "sparkle"), workDir, "part-b");
    }
    if (mode === "animated") {
      cloudsPng = await renderSvgLayerPng(buildCloudsSvg(width, height), workDir, "clouds");
    }

    for (let i = 0; i < workScenes.length; i++) {
      const scene = workScenes[i];
      const dur = Math.max(2, Number(scene.duration) || 4);
      const frames = Math.round(dur * fps);
      const segPath = path.join(workDir, `seg-${i}.mp4`);

      let localVideo = null;
      let localImage = null;
      if (scene.clipUrl) {
        try { localVideo = await downloadToCache(scene.clipUrl, cacheDir, outputsDir); } catch { localVideo = null; }
      }
      if (!localVideo && scene.imageUrl) {
        try { localImage = await downloadToCache(scene.imageUrl, cacheDir, outputsDir); } catch { localImage = null; }
      }

      const isMascot = !localVideo && !localImage && mode === "animated" && ["wide", "close", "medium", "side", "split"].includes(scene.shot);
      const hasBgMedia = Boolean(localVideo || localImage);

      const inputs = [];
      const fc = [];
      let nextIn = 0;

      if (localVideo) {
        inputs.push("-stream_loop", "-1", "-i", localVideo);
        fc.push(`[${nextIn}:v]scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},fps=${fps},eq=${gradeEq},trim=duration=${dur},setpts=PTS-STARTPTS[base0]`);
        nextIn++;
        const scrimPng = await renderSvgLayerPng(buildStaticBaseSvg({ scene, look, width, height, hasBgMedia: true }), workDir, `s${i}-scrim`);
        inputs.push("-loop", "1", "-t", String(dur), "-i", scrimPng);
        fc.push(`[base0][${nextIn}:v]overlay=0:0[bgcur0]`);
        nextIn++;
      } else if (localImage) {
        const zStep = (0.14 / Math.max(1, frames)).toFixed(6);
        const zpExpr = i % 2 === 0
          ? `zoompan=z='min(zoom+${zStep},1.14)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`
          : `zoompan=z='if(eq(on,1),1.14,max(1.0,zoom-${zStep}))':x='iw/2-(iw/zoom/2)+sin(on/45)*12':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`;
        inputs.push("-i", localImage);
        fc.push(`[${nextIn}:v]scale=${width * 2}:${height * 2}:force_original_aspect_ratio=increase,crop=${width * 2}:${height * 2},${zpExpr},eq=${gradeEq},setpts=PTS-STARTPTS[base0]`);
        nextIn++;
        const scrimPng = await renderSvgLayerPng(buildStaticBaseSvg({ scene, look, width, height, hasBgMedia: true }), workDir, `s${i}-scrim`);
        inputs.push("-loop", "1", "-t", String(dur), "-i", scrimPng);
        fc.push(`[base0][${nextIn}:v]overlay=0:0[bgcur0]`);
        nextIn++;
      } else if (isMascot) {
        const m = mascotParts(scene.speaker || "bobo", width, height);
        const bgPng = await renderSvgLayerPng(m.bg, workDir, `s${i}-mbg`);
        const bodyPng = await renderSvgLayerPng(m.body, workDir, `s${i}-mbody`);
        const mouthPng = await renderSvgLayerPng(m.mouth, workDir, `s${i}-mmouth`);
        const blinkPng = await renderSvgLayerPng(m.blink, workDir, `s${i}-mblink`);
        const bIdx = nextIn; inputs.push("-loop", "1", "-t", String(dur), "-i", bgPng); nextIn++;
        const cIdx = nextIn; inputs.push("-loop", "1", "-t", String(dur), "-i", cloudsPng); nextIn++;
        const mbIdx = nextIn; inputs.push("-loop", "1", "-t", String(dur), "-i", bodyPng); nextIn++;
        const mmIdx = nextIn; inputs.push("-loop", "1", "-t", String(dur), "-i", mouthPng); nextIn++;
        const mkIdx = nextIn; inputs.push("-loop", "1", "-t", String(dur), "-i", blinkPng); nextIn++;

        const sUnit = Math.min(width, height) / 540;
        const bounceY = `-${(9 * sUnit).toFixed(1)}*abs(sin(t*4.8))+${(54 * sUnit).toFixed(1)}*pow(max(0,1-t/0.46),3)`;
        fc.push(
          `[${bIdx}:v]fps=${fps}[mbg]`,
          `[${cIdx}:v]fps=${fps},format=rgba,scroll=h=0.0011:v=0[cld]`,
          `[mbg][cld]overlay=0:0[mbgc]`,
          `[${mbIdx}:v]fps=${fps},format=rgba[mbody]`,
          `[${mmIdx}:v]fps=${fps},format=rgba[mmouth]`,
          `[${mkIdx}:v]fps=${fps},format=rgba[mblink]`,
          `[mbgc][mbody]overlay=x=0:y='${bounceY}'[mb1]`,
          `[mb1][mmouth]overlay=x=0:y='${bounceY}':enable='lt(mod(t,0.34),0.19)'[mb2]`,
          `[mb2][mblink]overlay=x=0:y='${bounceY}':enable='lt(mod(t,2.4),0.13)'[bgcur0]`,
        );
      } else {
        const basePng = await renderSvgLayerPng(buildStaticBaseSvg({ scene, look, width, height, hasBgMedia: false }), workDir, `s${i}-base`);
        inputs.push("-loop", "1", "-t", String(dur), "-i", basePng);
        fc.push(`[${nextIn}:v]fps=${fps}[bgcur0]`);
        nextIn++;
      }

      let cur = "bgcur0";

      if (partBackPng && partFrontPng) {
        const p1 = nextIn; inputs.push("-loop", "1", "-t", String(dur), "-i", partBackPng); nextIn++;
        const p2 = nextIn; inputs.push("-loop", "1", "-t", String(dur), "-i", partFrontPng); nextIn++;
        const v1 = i % 2 === 0 ? -0.0028 : -0.0022;
        const h1 = i % 2 === 0 ? 0.0009 : -0.0008;
        fc.push(
          `[${p1}:v]fps=${fps},format=rgba,scroll=v=${v1}:h=${h1}[pa]`,
          `[${cur}][pa]overlay=0:0[wp1]`,
          `[${p2}:v]fps=${fps},format=rgba,scroll=v=-0.0052:h=${(-h1 * 1.4).toFixed(4)}[pb]`,
          `[wp1][pb]overlay=0:0[wp2]`,
        );
        cur = "wp2";
      }

      const layers = await buildAnimatedLayers({ scene, look, width, height, hasBgMedia, isMascot, showAiTag, mode, workDir, idx: i });
      for (let li = 0; li < layers.length; li++) {
        const l = layers[li];
        const lIn = nextIn;
        inputs.push("-loop", "1", "-t", String(dur), "-i", l.png);
        nextIn++;
        const lTag = `ly${li}`;
        const outTag = `co${li}`;
        const d = l.delay.toFixed(2);

        if (l.anim === "slideUp") {
          fc.push(
            `[${lIn}:v]fps=${fps},format=rgba,fade=t=in:st=${d}:d=0.38:alpha=1[${lTag}]`,
            `[${cur}][${lTag}]overlay=x=0:y='${l.dist.toFixed(1)}*pow(max(0,1-(t-${d})/0.52),3)':enable='gte(t,${d})'[${outTag}]`,
          );
        } else if (l.anim === "slideLeft") {
          fc.push(
            `[${lIn}:v]fps=${fps},format=rgba,fade=t=in:st=${d}:d=0.32:alpha=1[${lTag}]`,
            `[${cur}][${lTag}]overlay=x='-${l.dist.toFixed(1)}*pow(max(0,1-(t-${d})/0.46),3)':y=0:enable='gte(t,${d})'[${outTag}]`,
          );
        } else if (l.anim === "bobSlide") {
          fc.push(
            `[${lIn}:v]fps=${fps},format=rgba,fade=t=in:st=${d}:d=0.34:alpha=1[${lTag}]`,
            `[${cur}][${lTag}]overlay=x=0:y='${l.dist.toFixed(1)}*pow(max(0,1-(t-${d})/0.45),3)+6*sin(t*3.2+${l.phase.toFixed(2)})':enable='gte(t,${d})'[${outTag}]`,
          );
        } else if (l.anim === "mapPin") {
          const pExpr = `min(1,max(0,(t-0.2)/${Math.max(1.2, dur - 0.8).toFixed(2)}))`;
          const px = `pow(1-${pExpr},2)*${(width * 0.14).toFixed(1)}+2*(1-${pExpr})*${pExpr}*${(width * 0.48).toFixed(1)}+pow(${pExpr},2)*${(width * 0.84).toFixed(1)}-${l.pinR}`;
          const py = `pow(1-${pExpr},2)*${(height * 0.65).toFixed(1)}+2*(1-${pExpr})*${pExpr}*${(height * 0.34).toFixed(1)}+pow(${pExpr},2)*${(height * 0.54).toFixed(1)}-${l.pinR}`;
          fc.push(
            `[${lIn}:v]fps=${fps},format=rgba[${lTag}]`,
            `[${cur}][${lTag}]overlay=x='${px}':y='${py}'[${outTag}]`,
          );
        } else {
          fc.push(
            `[${lIn}:v]fps=${fps},format=rgba[${lTag}]`,
            `[${cur}][${lTag}]overlay=0:0[${outTag}]`,
          );
        }
        cur = outTag;
      }

      fc.push(`[${cur}]format=yuv420p[vout]`);
      const args = ["-y", "-loglevel", "error", ...inputs, "-filter_complex", fc.join(";"), "-map", "[vout]", "-t", String(dur), "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p", segPath];
      await execFileAsync("ffmpeg", args);
      segmentPaths.push({ path: segPath, dur });
    }

    const totalDur = segmentPaths.reduce((acc, sp) => acc + sp.dur, 0) - Math.max(0, segmentPaths.length - 1) * xfadeDur;

    const finalInputs = [];
    const finalFc = [];
    for (const sp of segmentPaths) {
      finalInputs.push("-i", sp.path);
    }

    let vidTag;
    if (useXfade) {
      let offset = segmentPaths[0].dur - xfadeDur;
      let prev = "0:v";
      for (let i = 1; i < segmentPaths.length; i++) {
        const trans = pickTransition(look.cuts, i - 1);
        const outTag = `xf${i}`;
        finalFc.push(`[${prev}][${i}:v]xfade=transition=${trans}:duration=${xfadeDur}:offset=${offset.toFixed(3)}[${outTag}]`);
        prev = outTag;
        if (i < segmentPaths.length - 1) offset += segmentPaths[i].dur - xfadeDur;
      }
      vidTag = prev;
    } else {
      finalFc.push(`${segmentPaths.map((_, i) => `[${i}:v]`).join("")}concat=n=${segmentPaths.length}:v=1:a=0[catv]`);
      vidTag = "catv";
    }

    const barH = Math.max(6, Math.round(height * 0.006));
    finalFc.push(`[${vidTag}]drawbox=x=0:y=0:w=iw:h=${barH}:color=black@0.28:t=fill[pb0]`);
    const barPng = await renderSvgLayerPng(wrapSvg(width, barH, `<rect width="${width}" height="${barH}" fill="${look.accent || "#ffe14a"}"/>`), workDir, "progbar");
    const barIdx = segmentPaths.length;
    finalInputs.push("-loop", "1", "-t", String(totalDur), "-i", barPng);
    finalFc.push(`[${barIdx}:v]fps=${fps}[barv]`, `[pb0][barv]overlay=x='-W+W*t/${totalDur.toFixed(3)}':y=0[pb1]`);

    // Build mixed audio track (per-scene neural voiceover + ducked music bed + cut whooshes)
    let localAudio = null;
    if (audioUrl) {
      try { localAudio = await downloadToCache(audioUrl, cacheDir, outputsDir); } catch { localAudio = null; }
    }

    const sceneStarts = [];
    {
      let c = 0;
      for (let i = 0; i < segmentPaths.length; i++) {
        sceneStarts.push(c);
        c += segmentPaths[i].dur - (i < segmentPaths.length - 1 ? xfadeDur : 0);
      }
    }

    const musicMood = music === "auto"
      ? (["fun", "loud", "playful"].includes(look.group) ? "upbeat" : "ambient")
      : music;
    const musicPath = musicMood !== "none" ? await generateMusicBed(musicMood, totalDur, workDir) : null;
    const whooshPath = sfx && useXfade && segmentPaths.length > 1 ? await generateWhooshSfx(workDir) : null;

    let nextAIn = barIdx + 1;
    const mixTags = [];

    if (localAudio) {
      finalInputs.push("-i", localAudio);
      finalFc.push(`[${nextAIn}:a]apad,aformat=sample_rates=48000:channel_layouts=stereo,volume=1.1[vo_all]`);
      mixTags.push("[vo_all]");
      nextAIn++;
    } else if (voiceClips.some((v) => v.ok && v.path)) {
      const voTags = [];
      for (let i = 0; i < voiceClips.length; i++) {
        const v = voiceClips[i];
        if (!v.ok || !v.path) continue;
        finalInputs.push("-i", v.path);
        const delayMs = Math.round((sceneStarts[i] + 0.16) * 1000);
        const tag = `vo${i}`;
        finalFc.push(`[${nextAIn}:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=${delayMs}|${delayMs},volume=1.15[${tag}]`);
        voTags.push(`[${tag}]`);
        nextAIn++;
      }
      if (voTags.length === 1) {
        finalFc.push(`${voTags[0]}apad[vo_all]`);
      } else {
        finalFc.push(`${voTags.join("")}amix=inputs=${voTags.length}:normalize=0:dropout_transition=0,apad[vo_all]`);
      }
      mixTags.push("[vo_all]");
    }

    if (musicPath) {
      finalInputs.push("-i", musicPath);
      const hasVoice = mixTags.length > 0;
      const mVol = hasVoice ? 0.55 : 1.0;
      finalFc.push(`[${nextAIn}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=${mVol}[mus]`);
      mixTags.push("[mus]");
      nextAIn++;
    }

    if (whooshPath) {
      const sfxTags = [];
      for (let i = 1; i < sceneStarts.length; i++) {
        finalInputs.push("-i", whooshPath);
        const dMs = Math.max(0, Math.round((sceneStarts[i] - 0.12) * 1000));
        const tag = `sf${i}`;
        finalFc.push(`[${nextAIn}:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=${dMs}|${dMs},volume=0.85[${tag}]`);
        sfxTags.push(`[${tag}]`);
        nextAIn++;
      }
      if (sfxTags.length === 1) {
        mixTags.push(sfxTags[0]);
      } else if (sfxTags.length > 1) {
        finalFc.push(`${sfxTags.join("")}amix=inputs=${sfxTags.length}:normalize=0:dropout_transition=0[sfx_all]`);
        mixTags.push("[sfx_all]");
      }
    }

    const audioMap = [];
    if (!mixTags.length) {
      finalInputs.push("-f", "lavfi", "-t", String(totalDur), "-i", "anullsrc=channel_layout=stereo:sample_rate=48000");
      audioMap.push("-map", `${nextAIn}:a:0`);
    } else if (mixTags.length === 1) {
      finalFc.push(`${mixTags[0]}alimiter=limit=0.95[finala]`);
      audioMap.push("-map", "[finala]");
    } else {
      finalFc.push(`${mixTags.join("")}amix=inputs=${mixTags.length}:normalize=0:dropout_transition=0,alimiter=limit=0.95[finala]`);
      audioMap.push("-map", "[finala]");
    }

    const assText = buildAssSubtitles(workScenes, look, width, height, xfadeDur, sceneWordTimings);
    if (assText) {
      const assPath = path.join(workDir, "subs.ass");
      fs.writeFileSync(assPath, assText, "utf-8");
      const escapedAss = assPath.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/'/g, "\\'");
      finalFc.push(`[pb1]ass='${escapedAss}',format=yuv420p[finalv]`);
    } else {
      finalFc.push(`[pb1]format=yuv420p[finalv]`);
    }

    const outName = `reel-${Date.now()}.mp4`;
    const outPath = path.join(outputsDir, outName);
    const finalArgs = [
      "-y", "-loglevel", "error",
      ...finalInputs,
      "-filter_complex", finalFc.join(";"),
      "-map", "[finalv]",
      ...audioMap,
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "128k", "-ar", "48000",
      "-t", String(totalDur.toFixed(2)),
      "-movflags", "+faststart",
      "-metadata", "comment=Generated locally with Reel Studio v2 (animated)",
      outPath,
    ];
    await execFileAsync("ffmpeg", finalArgs);
    const stat = fs.statSync(outPath);
    return {
      file: outName,
      url: `/outputs/${outName}`,
      size: stat.size,
      duration: Math.round(totalDur * 10) / 10,
      width,
      height,
      sceneCount: workScenes.length,
      voiceSynced: Boolean(sceneWordTimings),
      musicMood,
      sfxUsed: Boolean(whooshPath),
      renderMs: Date.now() - t0,
    };
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}
