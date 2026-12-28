/* Tactile Analog Editorial / Archival Light-Table — Continuous Word-Locked Motion! */
(function () {
  const { clamp, lerp, easeOutCubic, easeOutQuart, easeOutBack, easeInOutCubic, esc, computeReticleLayout, parseTimelineItem, mulberry32 } = window.CinemaUtils;

  let PAPER_DATA_URL = "";
  function getPaperFiberUrl() {
    if (PAPER_DATA_URL) return PAPER_DATA_URL;
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(256, 256);
    const rng = mulberry32(1977);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(175 + rng() * 68);
      img.data[i] = v; img.data[i + 1] = v - 6; img.data[i + 2] = v - 16; img.data[i + 3] = 36;
    }
    ctx.putImageData(img, 0, 0);
    ctx.strokeStyle = "rgba(110, 92, 68, 0.14)"; ctx.lineWidth = 0.7;
    for (let k = 0; k < 55; k++) {
      const x = rng() * 256, y = rng() * 256, ang = rng() * Math.PI * 2, len = 6 + rng() * 18;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); ctx.stroke();
    }
    PAPER_DATA_URL = c.toDataURL("image/png");
    return PAPER_DATA_URL;
  }
  const paperFiberDiv = () => `<div class="ed-fiber" style="background:url(${getPaperFiberUrl()}) repeat"></div>`;

  function buildEdWords(text) {
    let idx = 0;
    return String(text || "").split("\n").map((line) =>
      line.split(/\s+/).filter(Boolean).map((w) => `<span class="ed-wmask"><span class="ed-win" data-ewi="${idx++}">${esc(w)}</span></span>`).join("")
    ).join("<br/>");
  }

  function ensureFilters() {
    if (!document.getElementById("edRough")) {
      const wrap = document.createElement("div");
      wrap.innerHTML = `<svg width="0" height="0" style="position:absolute"><defs>
        <filter id="edRough"><feTurbulence type="fractalNoise" baseFrequency="0.032" numOctaves="2" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="2.8" xChannelSelector="R" yChannelSelector="G"/></filter>
      </defs></svg>`;
      document.body.appendChild(wrap.firstChild);
    }
  }

  // Helper: read word-locked cue time (seconds from scene start), falling back cleanly
  const cueAt = (sc, key, fallback) => (sc.cues && typeof sc.cues[key] === "number" ? sc.cues[key] : fallback);

  // Continuous ambient dust/sunlight canvas for darkroom scenes (warm ivory/amber — zero neon!)
  function drawWarmDust(cv, localT, W, H, S, seed, count, beamCenterX, beamAngle) {
    if (!cv) return;
    const ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, W, H);
    if (beamCenterX !== null) {
      ctx.save(); ctx.translate(beamCenterX, H * 0.48); ctx.rotate(beamAngle);
      const bw = (150 + Math.sin(localT * 0.9) * 26) * S;
      const g = ctx.createLinearGradient(-bw, 0, bw, 0);
      g.addColorStop(0, "rgba(255,232,188,0)");
      g.addColorStop(0.5, `rgba(242,216,166,${(0.14 + 0.035 * Math.sin(localT * 1.1)).toFixed(3)})`);
      g.addColorStop(1, "rgba(255,232,188,0)");
      ctx.fillStyle = g; ctx.fillRect(-bw, -H * 0.9, bw * 2, H * 1.8);
      ctx.restore();
    }
    const rng = mulberry32(seed);
    for (let i = 0; i < count; i++) {
      const bx = rng() * W, by = rng() * H;
      const vx = (rng() - 0.5) * 28 * S, vy = -(10 + rng() * 26) * S;
      const px = ((bx + vx * localT + Math.sin(localT * (0.9 + rng()) + i) * 20 * S) % W + W) % W;
      const py = ((by + vy * localT) % H + H) % H;
      let boost = 1.0;
      if (beamCenterX !== null) {
        const perp = Math.abs((px - beamCenterX) * Math.cos(beamAngle) + (py - H * 0.48) * Math.sin(beamAngle));
        boost = 0.22 + clamp(1 - perp / (135 * S), 0, 1) * 1.4;
      }
      const al = clamp((0.10 + rng() * 0.26) * boost * (0.7 + 0.3 * Math.sin(localT * 3.1 + i)), 0, 0.82);
      ctx.fillStyle = `rgba(248, 232, 198, ${al.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(px, py, (0.8 + rng() * 1.8) * S, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Live hand-inked drafting orbital compass diagram right on warm cotton paper!
  function drawPaperOrbits(cv, sc, localT, dur, W, H, S) {
    if (!cv) return;
    const ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, W, H);
    const p = clamp(localT / Math.max(1, dur - 0.1));
    const cx = W * 0.39 + Math.sin(localT * 0.6) * 5 * S;
    const cy = H * 0.60 + Math.cos(localT * 0.48) * 4 * S;
    const tilt = 0.42;
    const scale = lerp(1.06, 0.78, easeInOutCubic(clamp(p * 1.02)));

    // Subtle sepia drafting compass ticks around outer rim
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(localT * 0.08);
    ctx.strokeStyle = "rgba(80, 64, 44, 0.16)"; ctx.lineWidth = 1.2 * S;
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const r0 = 248 * S * scale, r1 = (k % 6 === 0 ? 260 : 254) * S * scale;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0 * tilt); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1 * tilt); ctx.stroke();
    }
    ctx.restore();

    // Inked Sun core
    ctx.fillStyle = "#b8892c"; ctx.beginPath(); ctx.arc(cx, cy, 10 * S * scale, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(184, 137, 44, 0.42)"; ctx.lineWidth = 1.5 * S;
    const srp = (localT * 0.45) % 1;
    ctx.beginPath(); ctx.arc(cx, cy, (14 + srp * 32) * S * scale, 0, Math.PI * 2); ctx.stroke();

    const planets = [
      { name: "Earth",   r: 68,  ang: 0.9,  spd: 0.62, sz: 5.2, col: "#1e3a52" },
      { name: "Jupiter", r: 128, ang: -0.9, spd: 0.30, sz: 9.0, col: "#5b4832" },
      { name: "Saturn",  r: 184, ang: 2.1,  spd: 0.21, sz: 7.4, col: "#b8892c", ring: true },
      { name: "Neptune", r: 238, ang: -0.35,spd: 0.14, sz: 5.8, col: "#254e7a" },
    ];
    let earthPos = { x: cx, y: cy };
    planets.forEach((pl) => {
      const rx = pl.r * S * scale, ry = rx * tilt;
      ctx.strokeStyle = pl.name === "Neptune" ? "rgba(37,78,122,0.40)" : "rgba(42,34,24,0.22)";
      ctx.lineWidth = (pl.name === "Neptune" ? 1.5 : 1.1) * S;
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, -0.10, 0, Math.PI * 2); ctx.stroke();

      const a = pl.ang + localT * pl.spd;
      const ex = Math.cos(a) * rx, ey = Math.sin(a) * ry;
      const rot = -0.10;
      const px = cx + ex * Math.cos(rot) - ey * Math.sin(rot);
      const py = cy + ex * Math.sin(rot) + ey * Math.cos(rot);
      if (pl.name === "Earth") earthPos = { x: px, y: py };

      if (pl.ring) {
        ctx.save(); ctx.translate(px, py); ctx.rotate(-0.3);
        ctx.strokeStyle = "#8a6822"; ctx.lineWidth = 1.9 * S * scale;
        ctx.beginPath(); ctx.ellipse(0, 0, pl.sz * 2.0 * S * scale, pl.sz * 0.65 * S * scale, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = pl.col; ctx.beginPath(); ctx.arc(px, py, pl.sz * S * scale, 0, Math.PI * 2); ctx.fill();
      ctx.font = `italic ${12.5 * S}px 'DM Serif Display', Georgia, serif`;
      ctx.fillStyle = pl.col; ctx.fillText(pl.name, px + (pl.sz + 5) * S * scale, py + 4 * S);
    });

    // Animated vermilion fountain-pen trajectory surging outward past Neptune!
    const t0 = cueAt(sc, "traj", 0.3);
    const tp = easeOutCubic(clamp((localT - t0) / Math.max(1.8, dur * 0.52)));
    const pStart = { x: cx + Math.cos(0.9) * 68 * S * scale, y: cy + Math.sin(0.9) * 68 * S * scale * tilt };
    const pCtrl  = { x: cx + 115 * S * scale, y: cy - 88 * S * scale };
    const pEnd   = { x: Math.min(W - 44 * S, cx + 295 * S * scale), y: cy - 175 * S * scale };
    const bez = (u) => ({
      x: (1 - u) * (1 - u) * pStart.x + 2 * (1 - u) * u * pCtrl.x + u * u * pEnd.x,
      y: (1 - u) * (1 - u) * pStart.y + 2 * (1 - u) * u * pCtrl.y + u * u * pEnd.y,
    });

    ctx.strokeStyle = "rgba(196, 61, 44, 0.25)"; ctx.lineWidth = 2 * S;
    ctx.setLineDash([6 * S, 6 * S]); ctx.lineDashOffset = -localT * 22 * S;
    ctx.beginPath(); ctx.moveTo(pStart.x, pStart.y); ctx.quadraticCurveTo(pCtrl.x, pCtrl.y, pEnd.x, pEnd.y); ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = "#c43d2c"; ctx.lineWidth = 3.2 * S;
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const pt = bez((i / 48) * tp);
      if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();

    // Moving ink nib + pulse ring at Voyager's current position!
    const tip = bez(tp);
    const tipRp = (localT * 1.2) % 1;
    ctx.strokeStyle = `rgba(196,61,44,${(1 - tipRp) * 0.65})`; ctx.lineWidth = 1.6 * S;
    ctx.beginPath(); ctx.arc(tip.x, tip.y, (6 + tipRp * 22) * S, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#c43d2c"; ctx.beginPath(); ctx.arc(tip.x, tip.y, 4.5 * S, 0, Math.PI * 2); ctx.fill();
    ctx.font = `italic 400 ${13 * S}px 'DM Serif Display', Georgia, serif`;
    ctx.fillStyle = "#c43d2c"; ctx.fillText("Voyager 1", tip.x - 62 * S, tip.y - 10 * S);

    // Subtle look-back ink dash back to Earth once Voyager reaches deep space!
    if (localT > cueAt(sc, "lookback", 2.8)) {
      const lp = easeOutCubic(clamp((localT - cueAt(sc, "lookback", 2.8)) / 0.8));
      ctx.save(); ctx.setLineDash([4 * S, 5 * S]); ctx.lineDashOffset = -localT * 26 * S;
      ctx.strokeStyle = "rgba(30,58,82,0.72)"; ctx.lineWidth = 1.6 * S;
      ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.lineTo(lerp(tip.x, earthPos.x, lp), lerp(tip.y, earthPos.y, lp)); ctx.stroke();
      ctx.restore();
    }
  }

  function buildEditorialScene(sc, shot, i, ctx) {
    ensureFilters();
    const { W, H, S } = ctx;
    const img = sc.imageDataUrl || sc.imageUrl || "";
    const extra0 = (sc.extraImages || [])[0] || "";

    if (shot === "photo_chapter") {
      return `
        <div class="ed-cam">
          <img class="ed-film-bg" src="${img}" alt="" />
          <svg class="ed-annot-svg" viewBox="0 0 ${W} ${H}" style="position:absolute;inset:0;width:100%;height:100%;z-index:12;pointer-events:none">
            <g filter="url(#edRough)">
              <circle class="ed-dish-ring" cx="${W * 0.24}" cy="${H * 0.36}" r="${58 * S}" fill="none" stroke="rgba(244,234,214,0.82)" stroke-width="${2.2 * S}" stroke-linecap="round"/>
              <path class="ed-dish-arr" d="M ${W * 0.37} ${H * 0.28} Q ${W * 0.32} ${H * 0.30} ${W * 0.29} ${H * 0.33}" fill="none" stroke="#f7c980" stroke-width="${2.2 * S}" stroke-linecap="round"/>
            </g>
            <text class="ed-dish-lbl" x="${W * 0.38}" y="${H * 0.275}" fill="#f7e5c0" font-family="'DM Serif Display', Georgia, serif" font-style="italic" font-size="${18 * S}">Voyager 1</text>
          </svg>
        </div>
        <canvas class="ed-dust-cv" width="${W}" height="${H}" style="position:absolute;inset:0;width:100%;height:100%;z-index:8;pointer-events:none"></canvas>
        <div class="ed-sprocket-rail"></div>
        <div class="ed-warm-scrim"></div>
        <div class="ed-head is-bottom">
          ${sc.stamp ? `<div class="ed-stamp is-light">${esc(sc.stamp)}</div>` : ""}
          <h1 class="ed-title is-cream" style="font-size:${49 * S}px">${buildEdWords(sc.headline)}</h1>
          ${sc.subtext ? `<p class="ed-lead is-cream">${esc(sc.subtext)}</p>` : ""}
        </div>`;
    }

    if (shot === "paper_table") {
      return `
        <div class="ed-paper-bg"></div>
        ${paperFiberDiv()}
        <div class="ed-window-light"></div>
        <div class="ed-cam">
          <canvas class="ed-orbit-cv" width="${W}" height="${H}" style="position:absolute;inset:0;width:100%;height:100%;z-index:10"></canvas>
          ${img ? `<div class="ed-print ed-pt-1" style="right:${26 * S}px;top:${208 * S}px;width:${182 * S}px">
            <div class="ed-mask-tape"></div><img src="${img}" alt="" /><div class="ed-print-cap">${esc(sc.printCap || "Voyager 1 · 1977")}</div>
          </div>` : ""}
          <div class="ed-paper-stat" style="position:absolute;left:${38 * S}px;top:${266 * S}px;z-index:14">
            <div style="font-family:'DM Serif Display',Georgia,serif;font-size:${38 * S}px;color:#191613;line-height:0.95">${esc(sc.bigNote || "6 billion km")}</div>
            <div style="font-family:'Space Grotesk',sans-serif;font-weight:600;font-size:${13 * S}px;color:#5c4f41;margin-top:${4 * S}px">${esc(sc.bigNoteSub || "past the outer planets")}</div>
          </div>
        </div>
        <div class="ed-head">
          ${sc.stamp ? `<div class="ed-stamp">${esc(sc.stamp)}</div>` : ""}
          <h1 class="ed-title is-ink" style="font-size:${44 * S}px">${buildEdWords(sc.headline)}</h1>
          ${sc.subtext ? `<p class="ed-lead is-ink">${esc(sc.subtext)}</p>` : ""}
        </div>`;
    }

    if (shot === "grease_pencil") {
      return `
        <div class="ed-gp-stage"><img class="ed-gp-img" src="${img}" alt="" /></div>
        <canvas class="ed-dust-cv" width="${W}" height="${H}" style="position:absolute;inset:0;width:100%;height:100%;z-index:8;pointer-events:none"></canvas>
        <div class="ed-warm-scrim"></div>
        <div class="ed-head">
          ${sc.stamp ? `<div class="ed-stamp is-light">${esc(sc.stamp)}</div>` : ""}
          <h1 class="ed-title is-cream" style="font-size:${45 * S}px">${buildEdWords(sc.headline)}</h1>
          ${sc.subtext ? `<p class="ed-lead is-cream">${esc(sc.subtext)}</p>` : ""}
        </div>
        <svg class="ed-gp-svg" viewBox="0 0 ${W} ${H}">
          <g filter="url(#edRough)">
            <ellipse class="ed-gp-oval" cx="0" cy="0" rx="${44 * S}" ry="${39 * S}" fill="none" stroke="#d94e38" stroke-width="${4.2 * S}" stroke-linecap="round"/>
            <ellipse class="ed-gp-oval2" cx="0" cy="0" rx="${51 * S}" ry="${46 * S}" fill="none" stroke="rgba(217,78,56,0.58)" stroke-width="${1.9 * S}" stroke-linecap="round"/>
            <path class="ed-gp-arrow" d="M 0 0 Q 0 0 0 0" fill="none" stroke="#f3ede0" stroke-width="${2.4 * S}" stroke-linecap="round"/>
          </g>
        </svg>
        <div class="ed-brass-loupe" style="opacity:0"><img class="ed-brass-loupe-img" src="${img}" alt="" /><div class="ed-glass-sheen"></div></div>
        <div class="ed-margin-note" style="opacity:0">
          <div class="ed-margin-note-big">${esc(sc.noteTitle || "That's Earth.")}</div>
          ${sc.noteSub ? `<div class="ed-margin-note-small">${esc(sc.noteSub)}</div>` : ""}
        </div>`;
    }

    if (shot === "print_timeline") {
      const items = (sc.items || []).slice(0, 4).map((raw, k) => parseTimelineItem(raw, k));
      return `
        <div class="ed-paper-bg"></div>
        <div class="ed-ruled"></div>
        <div class="ed-ink-margin"></div>
        ${paperFiberDiv()}
        <div class="ed-window-light"></div>
        <div class="ed-cam">
          <div class="ed-head" style="padding-left:${68 * S}px">
            ${sc.stamp ? `<div class="ed-stamp">${esc(sc.stamp)}</div>` : ""}
            <h1 class="ed-title is-ink" style="font-size:${43 * S}px">${buildEdWords(sc.headline)}</h1>
          </div>
          ${img ? `<div class="ed-print ed-ledger-pic" style="right:${24 * S}px;top:${64 * S}px;width:${110 * S}px;padding:${5 * S}px ${5 * S}px ${16 * S}px">
            <div class="ed-mask-tape" style="width:${42 * S}px;height:${14 * S}px;top:${-7 * S}px"></div>
            <img src="${img}" alt="" style="filter:grayscale(1) sepia(0.22) contrast(1.1)" />
          </div>` : ""}
          <div class="ed-ledger">
            <div class="ed-ledger-line"></div>
            <div class="ed-pen-nib"></div>
            ${items.map((it, k) => {
              const descHtml = k === 1 && it.desc.includes("ends")
                ? esc(it.desc).replace("ends", `<span class="ed-paper-hl">ends</span>`)
                : k === 2 && it.desc.includes("Carl Sagan")
                  ? esc(it.desc).replace("Carl Sagan", `<span class="ed-paper-hl ed-hl-sagan">Carl Sagan</span>`)
                  : esc(it.desc);
              return `<div class="ed-ledger-row" data-li="${k}"><span class="ed-ledger-dot"></span><div class="ed-ledger-yr">${esc(it.year)}</div><div class="ed-ledger-txt">${descHtml}</div></div>`;
            }).join("")}
          </div>
        </div>`;
    }

    if (shot === "darkroom_diptych") {
      return `
        <div class="ed-darkroom-bg"></div>
        <canvas class="ed-dust-cv" width="${W}" height="${H}" style="position:absolute;inset:0;width:100%;height:100%;z-index:6;pointer-events:none"></canvas>
        <div class="ed-head">
          ${sc.stamp ? `<div class="ed-stamp is-light">${esc(sc.stamp)}</div>` : ""}
          <h1 class="ed-title is-cream" style="font-size:${44 * S}px">${buildEdWords(sc.headline)}</h1>
          ${sc.subtext ? `<p class="ed-lead is-cream">${esc(sc.subtext)}</p>` : ""}
        </div>
        <div class="ed-diptych">
          <div class="ed-diptych-inner">
            <img class="ed-diptych-img ed-dip-pbd" src="${extra0 || img}" alt="" />
            <div class="ed-diptych-top"><img class="ed-diptych-img ed-dip-spin" src="${img}" alt="" /></div>
            <div class="ed-diptych-bar"></div>
            <div class="ed-diptych-lbl" style="left:${10 * S}px">${esc(sc.labels?.[0] || "Before")}</div>
            <div class="ed-diptych-lbl" style="right:${10 * S}px">${esc(sc.labels?.[1] || "After")}</div>
          </div>
          <div class="ed-film-sprocket"><span>${esc(sc.edgeLeft || "FRAME 12A")}</span><span>${esc(sc.edgeRight || "ARCHIVAL PRINT")}</span></div>
          <div class="ed-ruler"><div class="ed-ruler-ticks"></div><div class="ed-ruler-mark"></div></div>
        </div>`;
    }

    const q = String(sc.headline || "");
    const hlWord = String(sc.highlight || "suspended in a sunbeam");
    const qHtml = q.includes(hlWord)
      ? esc(q.split(hlWord)[0]) + `<span class="ed-hl">${esc(hlWord)}</span>` + esc(q.split(hlWord).slice(1).join(hlWord))
      : esc(q);
    return `
      <div class="ed-darkroom-bg"></div>
      <canvas class="ed-projector-canvas" width="${W}" height="${H}" style="position:absolute;inset:0;width:100%;height:100%;z-index:4"></canvas>
      <div class="ed-head is-center">
        <div class="ed-quote-box">
          <div class="ed-mote-spacer" style="height:${62 * S}px"></div>
          <h1 class="ed-title is-cream" style="font-size:${42 * S}px;line-height:1.22">${qHtml}</h1>
          ${sc.subtext ? `<div class="ed-quote-attr">${esc(sc.subtext)}</div>` : ""}
        </div>
      </div>`;
  }

  function animateMaskedWords(el, localT) {
    el.querySelectorAll(".ed-win").forEach((w) => {
      const wp = clamp((localT - 0.08 - Number(w.dataset.ewi) * 0.075) / 0.45);
      w.style.transform = `translateY(${(1 - easeOutQuart(wp)) * 108}%)`;
      w.style.opacity = String(clamp(wp * 2.4));
    });
  }

  function updateEditorialScene(el, sc, shot, localT, dur, W, H, S) {
    animateMaskedWords(el, localT);
    const wl = el.querySelector(".ed-window-light");
    if (wl) wl.style.transform = `translateX(${Math.sin(localT * 0.65) * 48 * S}px) translateY(${Math.cos(localT * 0.42) * 18 * S}px)`;

    if (shot === "photo_chapter") {
      const p = easeInOutCubic(clamp(localT / dur));
      const bg = el.querySelector(".ed-film-bg");
      if (bg) bg.style.transform = `scale(${lerp(1.03, 1.15, p)}) translate(${lerp(-14 * S, 16 * S, p)}px, ${Math.sin(localT * 0.85) * 4 * S}px)`;
      const rail = el.querySelector(".ed-sprocket-rail");
      if (rail) rail.style.transform = `translateY(${-((localT * 28 * S) % (34 * S))}px)`;
      drawWarmDust(el.querySelector(".ed-dust-cv"), localT, W, H, S, 1102, 46, W * 0.82, 0.22);

      // Stamp slams down right on "Valentine's" cue
      const st = el.querySelector(".ed-stamp");
      if (st) {
        const stT = cueAt(sc, "stamp", 0.28);
        const sp = easeOutBack(clamp((localT - stT) / 0.30));
        st.style.transform = `rotate(-1.5deg) scale(${lerp(1.85, 1, sp)})`;
        st.style.opacity = String(clamp((localT - stT) / 0.14));
      }
      // Hand-drawn ink circle sketches around Voyager's dish right on "Voyager"!
      const vt = cueAt(sc, "voyager", 2.8);
      const ring = el.querySelector(".ed-dish-ring"), arr = el.querySelector(".ed-dish-arr"), lbl = el.querySelector(".ed-dish-lbl");
      if (ring && ring.getTotalLength) {
        const len = ring.getTotalLength();
        ring.style.strokeDasharray = String(len);
        ring.style.strokeDashoffset = String(len * (1 - easeOutCubic(clamp((localT - vt) / 0.65))));
      }
      if (arr && arr.getTotalLength) {
        const len = arr.getTotalLength();
        arr.style.strokeDasharray = String(len);
        arr.style.strokeDashoffset = String(len * (1 - easeOutCubic(clamp((localT - vt - 0.35) / 0.45))));
      }
      if (lbl) lbl.style.opacity = String(easeOutCubic(clamp((localT - vt - 0.55) / 0.4)));
    }

    if (shot === "paper_table") {
      // Overhead rostrum camera glides across the drafting table continuously!
      const cam = el.querySelector(".ed-cam");
      if (cam) {
        const cp = easeInOutCubic(clamp(localT / dur));
        cam.style.transform = `scale(${lerp(1.06, 1.0, cp)}) translate(${lerp(-16 * S, 10 * S, cp)}px, ${lerp(14 * S, -8 * S, cp)}px)`;
      }
      drawPaperOrbits(el.querySelector(".ed-orbit-cv"), sc, localT, dur, W, H, S);
      const print = el.querySelector(".ed-pt-1");
      if (print) {
        const ptT = cueAt(sc, "print", 0.4);
        const pp = easeOutBack(clamp((localT - ptT) / 0.62));
        print.style.transform = `translateY(${(1 - pp) * 80 * S}px) rotate(${lerp(14, 4.2, pp) + Math.sin(localT * 0.9) * 0.9}deg)`;
        print.style.opacity = String(clamp((localT - ptT) / 0.2));
      }
      const stat = el.querySelector(".ed-paper-stat");
      if (stat) {
        const sT = cueAt(sc, "stat", 0.9);
        const sp = easeOutBack(clamp((localT - sT) / 0.42));
        stat.style.transform = `translateY(${(1 - sp) * 20 * S}px) scale(${lerp(0.88, 1, sp)})`;
        stat.style.opacity = String(clamp((localT - sT) / 0.2));
      }
    }

    if (shot === "grease_pencil") {
      const img = el.querySelector(".ed-gp-img");
      const fx = Number(sc.focusX ?? 0.5943), fy = Number(sc.focusY ?? 0.5192);
      const aspect = Number(sc.imgAspect || 1.01);
      const zp = easeInOutCubic(clamp(localT / Math.max(2.0, dur * 0.72)));
      // Continuous macro push-in right toward Earth, never stopping!
      const zoom = lerp(1.04, 2.48, zp) + (localT / dur) * 0.22;
      const dx = W * 0.5 + Math.sin(localT * 0.75) * 8 * S;
      const dy = lerp(H * 0.52, H * 0.48, zp) + Math.cos(localT * 0.55) * 6 * S;
      const lay = computeReticleLayout(W, H, aspect, fx, fy, zoom, dx, dy);
      if (img) {
        img.style.width = `${lay.cw}px`; img.style.height = `${lay.ch}px`;
        img.style.transform = `translate(${lay.tx}px, ${lay.ty}px)`;
      }
      drawWarmDust(el.querySelector(".ed-dust-cv"), localT, W, H, S, 2364, 52, W * 0.56 + Math.sin(localT * 0.5) * 22 * S, 0.16);

      // Double wax-pencil circle sketches right on "Earth" / "faint" cue and gently breathes!
      const eT = cueAt(sc, "earth", 1.8);
      const dp = easeOutCubic(clamp((localT - eT) / 0.75));
      const breathe = 1 + Math.sin(localT * 3.0) * 0.045;
      const oval = el.querySelector(".ed-gp-oval"), oval2 = el.querySelector(".ed-gp-oval2");
      if (oval) {
        const c1 = 2 * Math.PI * 42 * S;
        oval.setAttribute("cx", lay.dotX.toFixed(1)); oval.setAttribute("cy", lay.dotY.toFixed(1));
        oval.setAttribute("transform", `translate(${lay.dotX.toFixed(1)},${lay.dotY.toFixed(1)}) scale(${breathe.toFixed(3)}) rotate(-12) translate(${(-lay.dotX).toFixed(1)},${(-lay.dotY).toFixed(1)})`);
        oval.style.strokeDasharray = String(c1); oval.style.strokeDashoffset = String(c1 * (1 - dp));
      }
      if (oval2) {
        const c2 = 2 * Math.PI * 49 * S;
        oval2.setAttribute("cx", lay.dotX.toFixed(1)); oval2.setAttribute("cy", lay.dotY.toFixed(1));
        oval2.style.strokeDasharray = String(c2); oval2.style.strokeDashoffset = String(c2 * (1 - easeOutCubic(clamp((localT - eT - 0.25) / 0.75))));
      }

      // Physical brass optical loupe slides in right on "single pixel"!
      const lT = cueAt(sc, "pixel", 3.4);
      const lpShow = easeOutBack(clamp((localT - lT) / 0.52));
      const loupe = el.querySelector(".ed-brass-loupe"), lImg = el.querySelector(".ed-brass-loupe-img");
      if (loupe && lImg) {
        const lr = 59 * S;
        const lx = clamp(lay.dotX - 180 * S, 24 * S, W - lr * 2 - 24 * S);
        const ly = clamp(lay.dotY - 165 * S, 196 * S, H * 0.44);
        loupe.style.left = `${lx}px`; loupe.style.top = `${ly}px`;
        loupe.style.transform = `translateY(${(1 - lpShow) * -40 * S}px) scale(${lerp(0.6, 1, lpShow)}) rotate(${Math.sin(localT * 0.8) * 1.6}deg)`;
        loupe.style.opacity = String(clamp((localT - lT) / 0.22));
        const mag = 6.8, lcw = lay.cw * (mag / zoom), lch = lay.ch * (mag / zoom);
        lImg.style.width = `${lcw}px`; lImg.style.height = `${lch}px`;
        lImg.style.transform = `translate(${lr - fx * lcw}px, ${lr - fy * lch}px)`;
      }

      const note = el.querySelector(".ed-margin-note"), arr = el.querySelector(".ed-gp-arrow");
      if (note) {
        const nT = cueAt(sc, "note", eT + 0.55);
        const np = easeOutQuart(clamp((localT - nT) / 0.5));
        const nx = clamp(lay.dotX - 15 * S, 28 * S, W - 238 * S);
        const ny = clamp(lay.dotY + 72 * S, H * 0.57, H * 0.69);
        note.style.left = `${nx}px`; note.style.top = `${ny}px`;
        note.style.transform = `rotate(-1.2deg) translateY(${(1 - np) * 18 * S}px)`;
        note.style.opacity = String(np);
        if (arr && arr.getTotalLength) {
          arr.setAttribute("d", `M ${nx + 60 * S} ${ny - 4 * S} Q ${nx + 38 * S} ${lay.dotY + 46 * S}, ${lay.dotX + 6 * S} ${lay.dotY + 42 * S}`);
          const al = arr.getTotalLength();
          arr.style.strokeDasharray = String(al); arr.style.strokeDashoffset = String(al * (1 - easeOutCubic(clamp((localT - nT - 0.15) / 0.42))));
        }
      }
    }

    if (shot === "print_timeline") {
      // Gentle living overhead camera tracking downward along the ruled ledger!
      const cam = el.querySelector(".ed-cam");
      if (cam) {
        const cp = easeInOutCubic(clamp(localT / dur));
        cam.style.transform = `translateY(${lerp(18 * S, -22 * S, cp)}px) scale(${lerp(1.03, 1.01, cp)})`;
      }
      const pic = el.querySelector(".ed-ledger-pic");
      if (pic) pic.style.transform = `rotate(${6 + Math.sin(localT * 0.85) * 1.4}deg) translateY(${Math.cos(localT * 0.6) * 5 * S}px)`;

      const lineP = easeOutCubic(clamp((localT - 0.15) / Math.max(2.0, dur * 0.68)));
      const ln = el.querySelector(".ed-ledger-line"), nib = el.querySelector(".ed-pen-nib");
      if (ln) ln.style.transform = `scaleY(${lineP})`;
      if (nib) {
        const ledgeH = el.querySelector(".ed-ledger")?.offsetHeight || 360 * S;
        nib.style.transform = `translateY(${(14 * S) + lineP * Math.max(100, ledgeH - 28 * S)}px) scale(${1 + Math.sin(localT * 6) * 0.12})`;
      }
      const cues = [0.22, 1.15, cueAt(sc, "sagan", 3.6), 4.6];
      el.querySelectorAll(".ed-ledger-row").forEach((r) => {
        const k = Number(r.dataset.li), tStart = cues[k] ?? (0.25 + k * 0.9);
        const p = easeOutBack(clamp((localT - tStart) / 0.46));
        r.style.transform = `translateX(${(1 - p) * -22 * S}px) translateY(${(1 - p) * 14 * S}px) rotate(${(k % 2 === 0 ? -0.6 : 0.7) + (1 - p) * 2.2}deg)`;
        r.style.opacity = String(clamp((localT - tStart) / 0.2));
      });
      // Word-locked amber ink highlighter sweeps!
      el.querySelectorAll(".ed-paper-hl").forEach((hl) => {
        const ht = hl.classList.contains("ed-hl-sagan") ? cueAt(sc, "sagan", 3.8) : cueAt(sc, "ended", 2.2);
        hl.style.setProperty("--phl", `${(easeOutCubic(clamp((localT - ht) / 0.65)) * 100).toFixed(1)}%`);
      });
    }

    if (shot === "darkroom_diptych") {
      drawWarmDust(el.querySelector(".ed-dust-cv"), localT, W, H, S, 5150, 44, null, 0);
      const dip = el.querySelector(".ed-diptych");
      if (dip) dip.style.transform = `translate(-50%, -44%) scale(${(1.0 + 0.035 * Math.sin(localT * 0.55)).toFixed(3)}) translateX(${Math.sin(localT * 0.48) * 6 * S}px)`;

      const top = el.querySelector(".ed-diptych-top"), bar = el.querySelector(".ed-diptych-bar"), spin = el.querySelector(".ed-dip-spin"), pbd = el.querySelector(".ed-dip-pbd");
      if (top && bar) {
        const pct = clamp(50 + Math.sin(localT * 1.1) * 32, 16, 84);
        top.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
        bar.style.left = `${pct}%`;
        const rt = el.querySelector(".ed-ruler-ticks");
        if (rt) rt.style.transform = `translateX(${-(pct * 0.6)}%)`;
      }
      if (spin) spin.style.transform = `scale(${(0.97 + 0.03 * Math.sin(localT * 0.7)).toFixed(3)}) rotate(${(localT * 2.2).toFixed(2)}deg)`;
      if (pbd) pbd.style.transform = `scale(${(1.0 + 0.06 * Math.sin(localT * 0.6)).toFixed(3)})`;
    }

    if (shot === "letterpress_finale") {
      const hl = el.querySelector(".ed-hl");
      if (hl) hl.style.setProperty("--hl", `${(easeInOutCubic(clamp((localT - 0.55) / 1.4)) * 100).toFixed(1)}%`);
      const qBox = el.querySelector(".ed-quote-box");
      if (qBox) qBox.style.transform = `translateY(${Math.sin(localT * 0.7) * 5 * S}px) scale(${lerp(1.04, 0.98, easeInOutCubic(clamp(localT / dur))).toFixed(3)})`;

      const cv = el.querySelector(".ed-projector-canvas");
      if (cv) {
        const ba = 0.22 + Math.sin(localT * 0.42) * 0.04;
        drawWarmDust(cv, localT, W, H, S, 1990, 125, W * 0.5, ba);
        // Tiny pulsing pale blue Earth mote hovering cleanly above the quote!
        const ctx = cv.getContext("2d");
        const ex = W * 0.5, ey = H * 0.30 + Math.sin(localT * 1.1) * 5 * S;
        const rp = (localT * 0.5) % 1;
        ctx.strokeStyle = `rgba(180,214,238,${(1 - rp) * 0.42})`; ctx.lineWidth = 1.4 * S;
        ctx.beginPath(); ctx.arc(ex, ey, (5 + rp * 42) * S, 0, Math.PI * 2); ctx.stroke();
        const eg = ctx.createRadialGradient(ex, ey, 0, ex, ey, 16 * S);
        eg.addColorStop(0, "rgba(225,240,255,1)"); eg.addColorStop(0.35, "rgba(162,206,238,0.68)"); eg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, ey, 16 * S, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  const EDITORIAL_SHOTS = new Set(["photo_chapter", "paper_table", "grease_pencil", "print_timeline", "darkroom_diptych", "letterpress_finale"]);
  window.CinemaEditorial = { EDITORIAL_SHOTS, buildEditorialScene, updateEditorialScene };
})();
