/* Shared Cinema v5 utilities, font pairings, shot aliases & layout helpers */
(function () {
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);
  const easeOutBack = (t) => { const c1 = 1.55, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function isDarkHex(hex) {
    const c = (hex || "#0f172a").replace("#", "").padEnd(6, "0");
    const rgb = [0, 2, 4].map((i) => {
      const v = (parseInt(c.slice(i, i + 2), 16) || 0) / 255;
      return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) < 0.36;
  }

  const contrastInk = (hex) => (isDarkHex(hex) ? "#ffffff" : "#0b0b0c");
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const hexToRgb = (hex) => {
    const c = (hex || "#38bdf8").replace("#", "").padEnd(6, "0");
    return [parseInt(c.slice(0, 2), 16) || 56, parseInt(c.slice(2, 4), 16) || 189, parseInt(c.slice(4, 6), 16) || 248];
  };
  const $ = (id) => document.getElementById(id);

  // Distinct display pairings per look font key
  function fontMeta(fontKey) {
    const map = {
      tall:    { display: "'Anton', 'Space Grotesk', sans-serif",        ls: "0.015em", body: "'Space Grotesk', sans-serif" },
      wide:    { display: "'Space Grotesk', 'Anton', sans-serif",        ls: "-0.03em", body: "'Space Grotesk', sans-serif" },
      sans:    { display: "'Space Grotesk', 'Anton', sans-serif",        ls: "-0.025em", body: "'Space Grotesk', sans-serif" },
      serif:   { display: "'DM Serif Display', Georgia, serif",          ls: "-0.015em", body: "'Space Grotesk', sans-serif" },
      elegant: { display: "'DM Serif Display', Georgia, serif",          ls: "0.005em",  body: "'Space Grotesk', sans-serif" },
      hand:    { display: "'Baloo 2', 'DM Serif Display', sans-serif",   ls: "-0.01em",  body: "'Baloo 2', sans-serif" },
      round:   { display: "'Baloo 2', 'Space Grotesk', sans-serif",      ls: "-0.01em",  body: "'Baloo 2', sans-serif" },
      comic:   { display: "'Bangers', 'Anton', sans-serif",              ls: "0.04em",   body: "'Space Grotesk', sans-serif" },
      mono:    { display: "'JetBrains Mono', monospace",                 ls: "-0.02em",  body: "'JetBrains Mono', monospace" },
    };
    return map[fontKey] || map.serif;
  }

  // Canonical shot names (backwards-compatible aliases for legacy/space names)
  const SHOT_ALIASES = {
    solar: "radial_system",
    reticle: "focus_loupe",
    voyager_flight: "craft_flyby",
    signal_beam: "signal_timeline",
    scale_orbit: "orbital_compare",
    mote_finale: "dust_quote",
  };
  const canonicalShot = (shot) => SHOT_ALIASES[shot] || shot || "full";

  function buildMaskedWords(text) {
    let wIdx = 0;
    return String(text || "").split("\n").map((line) =>
      line.split(/\s+/).filter(Boolean).map((w) => `<span class="wmask"><span class="win" data-wi="${wIdx++}">${esc(w)}</span></span>`).join("")
    ).join("<br/>");
  }

  function parseChartItem(raw, idx) {
    const parts = String(raw || "").split(":");
    if (parts.length >= 2) {
      const rhs = parts.slice(1).join(":").trim();
      const m = rhs.match(/^([^0-9.-]*)([0-9][0-9,]*(?:\.[0-9]+)?)(.*)$/);
      if (m) return { label: parts[0].trim(), pre: m[1], val: parseFloat(m[2].replace(/,/g, "")) || 0, suf: m[3] };
      return { label: parts[0].trim(), pre: "", val: parseFloat(rhs.replace(/,/g, "")) || 50, suf: "" };
    }
    return { label: String(raw), pre: "", val: 90 - idx * 22, suf: "%" };
  }

  function parseTimelineItem(raw, idx) {
    const s = String(raw || "");
    if (s.includes("|")) {
      const [yr, ...rest] = s.split("|");
      return { year: yr.trim(), desc: rest.join("|").trim() };
    }
    if (s.includes(":")) {
      const [yr, ...rest] = s.split(":");
      return { year: yr.trim(), desc: rest.join(":").trim() };
    }
    return { year: `0${idx + 1}`, desc: s.trim() };
  }

  const formatWithCommas = (num, decimals) =>
    Number(num).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

  function computeReticleLayout(W, H, imgAspect, fx, fy, zoom, destX, destY) {
    const stageAspect = W / H;
    let baseW, baseH;
    if (imgAspect > stageAspect) { baseH = H; baseW = H * imgAspect; }
    else { baseW = W; baseH = W / imgAspect; }
    const cw = baseW * zoom, ch = baseH * zoom;
    const tx = clamp(destX - fx * cw, W - cw, 0);
    const ty = clamp(destY - fy * ch, H - ch, 0);
    return { cw, ch, tx, ty, dotX: tx + fx * cw, dotY: ty + fy * ch };
  }

  // Dynamic headline auto-fit so long titles never clip or crowd content
  function autoFitHeadlineSize(text, basePx, isCenter, maxCharsPerLine = 18) {
    const len = String(text || "").replace(/\n/g, " ").trim().length;
    if (len <= maxCharsPerLine) return basePx;
    const factor = clamp(1 - (len - maxCharsPerLine) * (isCenter ? 0.012 : 0.01), 0.62, 1.0);
    return basePx * factor;
  }

  window.CinemaUtils = {
    clamp, lerp, easeOutExpo, easeOutCubic, easeOutQuart, easeOutBack, easeInOutCubic,
    mulberry32, isDarkHex, contrastInk, esc, hexToRgb, $, fontMeta,
    SHOT_ALIASES, canonicalShot, buildMaskedWords, parseChartItem, parseTimelineItem,
    formatWithCommas, computeReticleLayout, autoFitHeadlineSize,
  };
})();
