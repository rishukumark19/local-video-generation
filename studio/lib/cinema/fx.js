/* Look-aware atmospheric FX, pre-rendered film grain tiles, and multi-style captions */
(function () {
  const { mulberry32, esc, lerp, clamp, easeOutCubic, $ } = window.CinemaUtils;

  function resolveFxMode(cfg) {
    if (cfg.particles === false) return "none";
    if (cfg.fx && cfg.fx !== "auto") return cfg.fx;
    const g = (cfg.look?.group || "").toLowerCase();
    const n = (cfg.look?.name || "").toLowerCase();
    if (["orbit", "night", "signal"].includes(n)) return "stars";
    if (["terminal", "neon", "arcade"].includes(n)) return "scanlines";
    if (["playful", "candy", "party"].includes(n) || g === "fun") return "dust";
    return "grain";
  }

  function buildGrainTiles() {
    const tiles = [];
    const tw = 220, th = 220;
    for (let k = 0; k < 4; k++) {
      const c = document.createElement("canvas");
      c.width = tw; c.height = th;
      const cx = c.getContext("2d");
      const img = cx.createImageData(tw, th);
      const rng = mulberry32(9001 + k * 1337);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.floor(rng() * 255);
        img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 26;
      }
      cx.putImageData(img, 0, 0);
      tiles.push(c);
    }
    return tiles;
  }

  function buildParticles(fxMode, W, H, S) {
    const rng = mulberry32(4242);
    const count = fxMode === "stars" ? 95 : fxMode === "dust" ? 36 : fxMode === "bokeh" ? 40 : 22;
    return Array.from({ length: count }, () => ({
      x: rng() * W, y: rng() * H,
      vx: (rng() - 0.5) * (fxMode === "stars" ? 4 : 10) * S,
      vy: (fxMode === "stars" ? -3 - rng() * 5 : -8 - rng() * 16) * S,
      r: (fxMode === "stars" ? 0.5 + rng() * 1.45 : fxMode === "bokeh" ? 10 + rng() * 24 : 0.8 + rng() * 1.9) * S,
      twinkle: rng() * Math.PI * 2,
      alpha: fxMode === "stars" ? 0.25 + rng() * 0.55 : fxMode === "grain" ? 0.08 + rng() * 0.14 : 0.20 + rng() * 0.35,
    }));
  }

  function drawAtmosphere(t, state) {
    const cv = $("fx");
    const ctx = cv.getContext("2d");
    const W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    if (state.fxMode === "none") return;

    const [ar, ag, ab] = state.accentRgb;
    for (const p of state.particles) {
      const px = ((p.x + p.vx * t) % W + W) % W;
      const py = ((p.y + p.vy * t) % H + H) % H;
      const tw = 0.65 + 0.35 * Math.sin(t * 2.4 + p.twinkle);
      if (state.fxMode === "bokeh") {
        const g = ctx.createRadialGradient(px, py, 0, px, py, p.r);
        g.addColorStop(0, `rgba(${ar},${ag},${ab},${0.22 * tw})`);
        g.addColorStop(1, `rgba(${ar},${ag},${ab},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, p.r, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = `rgba(255,255,255,${(p.alpha * tw).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(px, py, p.r, 0, Math.PI * 2); ctx.fill();
      }
    }

    if (state.grainTiles.length && (state.fxMode === "grain" || state.fxMode === "stars" || state.fxMode === "dust")) {
      const gcv = $("grain");
      const gctx = gcv.getContext("2d");
      gctx.clearRect(0, 0, W, H);
      const tile = state.grainTiles[Math.floor(t * 14) % state.grainTiles.length];
      const pat = gctx.createPattern(tile, "repeat");
      if (pat) { gctx.fillStyle = pat; gctx.fillRect(0, 0, W, H); }
    }
  }

  function buildCaptionChunks(scenes, exactWords, capStyle, xf) {
    if (capStyle === "none") return [];
    const chunkSize = capStyle === "one" ? 1 : ["strip", "plain", "film", "film-dark", "cinema"].includes(capStyle) ? 5 : 3;
    let allWords = [];
    if (exactWords && exactWords.length) {
      allWords = exactWords.map((w) => ({ text: w.text, start: w.start, end: w.end }));
    } else {
      let cursor = 0;
      for (let i = 0; i < scenes.length; i++) {
        const dur = Number(scenes[i].duration) || 4;
        const ws = String(scenes[i].narration || "").trim().split(/\s+/).filter(Boolean);
        const sd = Math.max(0.8, dur - 0.55);
        ws.forEach((txt, k) => allWords.push({
          text: txt,
          start: cursor + 0.16 + (k * sd) / ws.length,
          end: cursor + 0.16 + ((k + 1) * sd) / ws.length,
        }));
        cursor += dur - (i < scenes.length - 1 ? xf : 0);
      }
    }
    const chunks = [];
    for (let i = 0; i < allWords.length; i += chunkSize) {
      const ch = allWords.slice(i, i + chunkSize);
      chunks.push({ start: ch[0].start, end: ch[ch.length - 1].end + 0.16, words: ch });
    }
    return chunks;
  }

  function renderCaptions(t, capStyle, chunks) {
    const capEl = $("captionBox");
    capEl.className = `cap-${capStyle}`;
    if (capStyle === "none") { capEl.innerHTML = ""; return; }
    const chunk = chunks.find((c) => t >= c.start && t <= c.end);
    if (!chunk) { capEl.innerHTML = ""; return; }
    const wordsHtml = chunk.words.map((w) => {
      const active = t >= w.start && t < w.end + 0.04;
      const pop = (capStyle === "pop" || capStyle === "one") && active
        ? lerp(1.18, 1.03, easeOutCubic(clamp((t - w.start) / 0.14))) : 1;
      return `<span class="cap-word ${active ? "is-active" : ""}" style="${pop !== 1 ? `transform:scale(${pop.toFixed(3)})` : ""}">${esc(w.text)}</span>`;
    }).join("");
    capEl.innerHTML = capStyle === "strip" ? `<span class="cap-strip-inner">${wordsHtml}</span>`
      : capStyle === "film-dark" ? `<span class="ed-paper-cap">${wordsHtml}</span>`
      : wordsHtml;
  }

  window.CinemaFx = { resolveFxMode, buildGrainTiles, buildParticles, drawAtmosphere, buildCaptionChunks, renderCaptions };
})();
