/* Cinema v6 Pro — Broadcast VFX Compositing, 3D-Shaded Orbits, Multi-Layer Bloom & Word-Locked Choreography */
(function () {
  const { clamp, lerp, easeOutExpo, easeOutCubic, easeOutQuart, easeOutBack, easeInOutCubic, esc, mulberry32, computeReticleLayout, parseTimelineItem } = window.CinemaUtils;

  const GOLD = [230, 194, 128];
  const ICE = [198, 220, 240];
  const cueAt = (sc, k, fb) => (sc.cues && typeof sc.cues[k] === "number" ? sc.cues[k] : fb);

  function buildProWords(text) {
    let idx = 0;
    return String(text || "").split("\n").map((line) =>
      line.split(/\s+/).filter(Boolean).map((w) => `<span class="pro-wmask"><span class="pro-win" data-pwi="${idx++}">${esc(w)}</span></span>`).join("")
    ).join("<br/>");
  }

  function drawObsidianBackdrop(ctx, W, H, localT, S, starSeed, speedMul = 1.0, streaks = false) {
    const bg = ctx.createRadialGradient(W * 0.52, H * 0.44, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.9);
    bg.addColorStop(0, "#121622");
    bg.addColorStop(0.45, "#090c13");
    bg.addColorStop(1, "#040508");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    // Subtle drifting warm/cool nebula clouds (cinema depth — never flat black!)
    for (let k = 0; k < 4; k++) {
      const nx = ((W * (0.18 + k * 0.28) - localT * (9 + k * 5) * speedMul * S) % (W + 420 * S) + (W + 420 * S)) % (W + 420 * S) - 210 * S;
      const ny = H * (0.20 + (k % 3) * 0.24) + Math.sin(localT * 0.35 + k * 1.4) * 22 * S;
      const nr = (230 + (k % 2) * 70) * S;
      const ng = ctx.createRadialGradient(nx, ny, 0, nx, ny, nr);
      ng.addColorStop(0, k % 2 === 0 ? "rgba(68, 92, 138, 0.14)" : "rgba(168, 128, 76, 0.08)");
      ng.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = ng; ctx.beginPath(); ctx.arc(nx, ny, nr, 0, Math.PI * 2); ctx.fill();
    }

    // 3-depth parallax starfield (warm K-type, crisp white, cool B-type)
    const rng = mulberry32(starSeed);
    for (let i = 0; i < 190; i++) {
      const layer = i % 3;
      const spd = (layer === 0 ? 7 : layer === 1 ? 24 : 68) * speedMul * S;
      const sx = ((rng() * W - localT * spd) % W + W) % W;
      const sy = ((rng() * H + localT * spd * (streaks ? 0.22 : 0.04)) % H + H) % H;
      const al = (layer === 0 ? 0.20 : layer === 1 ? 0.45 : 0.85) * (0.7 + 0.3 * Math.sin(localT * 2.8 + i * 1.3));
      const col = i % 11 === 0 ? "255,222,175" : i % 7 === 0 ? "190,220,255" : "255,255,255";
      if (streaks && layer === 2) {
        ctx.strokeStyle = `rgba(${col},${al.toFixed(2)})`; ctx.lineWidth = 1.35 * S;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 13 * S, sy - 3 * S); ctx.stroke();
      } else {
        ctx.fillStyle = `rgba(${col},${al.toFixed(2)})`;
        ctx.beginPath(); ctx.arc(sx, sy, (layer === 0 ? 0.5 : layer === 1 ? 0.85 : 1.35) * S, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawSunBloom(ctx, x, y, r, localT, S, anamorphic = true) {
    const breathe = 1 + Math.sin(localT * 2.0) * 0.06;
    const R = r * breathe;
    const g = ctx.createRadialGradient(x, y, R * 0.08, x, y, R * 5.4);
    g.addColorStop(0, "rgba(255, 252, 240, 1)");
    g.addColorStop(0.14, "rgba(255, 224, 158, 0.90)");
    g.addColorStop(0.36, "rgba(230, 162, 74, 0.24)");
    g.addColorStop(1, "rgba(230, 130, 40, 0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R * 5.4, 0, Math.PI * 2); ctx.fill();

    // Subtle rotating god-ray cross
    ctx.save(); ctx.translate(x, y); ctx.rotate(localT * 0.05);
    for (let k = 0; k < 6; k++) {
      ctx.rotate(Math.PI / 3);
      const rg = ctx.createLinearGradient(0, 0, R * 3.8, 0);
      rg.addColorStop(0, "rgba(255,238,200,0.16)"); rg.addColorStop(1, "rgba(255,238,200,0)");
      ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(0, -1.5 * S); ctx.lineTo(R * 3.8, 0); ctx.lineTo(0, 1.5 * S); ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    if (anamorphic) {
      const fl = ctx.createLinearGradient(x - R * 9.5, y, x + R * 9.5, y);
      fl.addColorStop(0, "rgba(180,215,255,0)");
      fl.addColorStop(0.38, "rgba(210,228,255,0.14)");
      fl.addColorStop(0.5, "rgba(255,244,218,0.68)");
      fl.addColorStop(0.62, "rgba(210,228,255,0.14)");
      fl.addColorStop(1, "rgba(180,215,255,0)");
      ctx.strokeStyle = fl; ctx.lineWidth = 1.6 * S;
      ctx.beginPath(); ctx.moveTo(x - R * 9.5, y); ctx.lineTo(x + R * 9.5, y); ctx.stroke();
    }
  }

  // 3D-shaded sphere helper (terminator shadows away from Sun center!)
  function drawShadedPlanet(ctx, px, py, radius, sunX, sunY, litCol, midCol, darkCol, rimCol) {
    const ang = Math.atan2(sunY - py, sunX - px);
    const lx = px + Math.cos(ang) * radius * 0.42;
    const ly = py + Math.sin(ang) * radius * 0.42;
    const sg = ctx.createRadialGradient(lx, ly, radius * 0.08, px, py, radius);
    sg.addColorStop(0, litCol);
    sg.addColorStop(0.55, midCol);
    sg.addColorStop(1, darkCol);
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(px, py, radius, 0, Math.PI * 2); ctx.fill();

    if (rimCol) {
      ctx.save();
      ctx.strokeStyle = rimCol; ctx.lineWidth = Math.max(1, radius * 0.14);
      ctx.beginPath(); ctx.arc(px, py, radius * 0.96, ang - 0.95, ang + 0.95); ctx.stroke();
      ctx.restore();
    }
  }

  function buildProScene(sc, shot, i, ctx) {
    const { W, H, S } = ctx;
    const img = sc.imageDataUrl || sc.imageUrl || "";
    const extra0 = (sc.extraImages || [])[0] || "";

    if (shot === "flyby_pro") {
      return `
        <canvas class="pro-canvas p-cv" width="${W}" height="${H}"></canvas>
        <div class="pro-vfx-layer">
          ${img ? `<img class="pro-craft-img" src="${img}" alt="" style="width:${485 * S}px;left:${34 * S}px;top:${208 * S}px" />` : ""}
        </div>
        <svg class="p-overlay-svg" viewBox="0 0 ${W} ${H}" style="position:absolute;inset:0;width:100%;height:100%;z-index:10;pointer-events:none">
          <g class="p-radio-arcs"></g>
          <line class="p-sight" stroke="rgba(230,194,128,0.82)" stroke-width="${1.5 * S}" stroke-dasharray="${5 * S} ${6 * S}" opacity="0"/>
        </svg>
        <div class="pro-top-scrim"></div><div class="pro-bot-scrim"></div>
        <div class="pro-hud-top"><span>VOYAGER 1 · <strong>17.0 km/s</strong></span><span>STATUS <strong class="pf-st">CRUISING</strong></span></div>
        <div class="pro-head is-bottom">
          ${sc.kicker ? `<div class="pro-kicker">${esc(sc.kicker)}</div>` : ""}
          <h1 class="pro-title" style="font-size:${49 * S}px">${buildProWords(sc.headline)}</h1>
          ${sc.subtext ? `<p class="pro-sub">${esc(sc.subtext)}</p>` : ""}
        </div>`;
    }

    if (shot === "solar_pro") {
      return `
        <canvas class="pro-canvas p-cv" width="${W}" height="${H}"></canvas>
        <div class="pro-top-scrim"></div><div class="pro-bot-scrim"></div>
        <div class="pro-head">
          ${sc.kicker ? `<div class="pro-kicker">${esc(sc.kicker)}</div>` : ""}
          <h1 class="pro-title" style="font-size:${43 * S}px">${buildProWords(sc.headline)}</h1>
          ${sc.subtext ? `<p class="pro-sub">${esc(sc.subtext)}</p>` : ""}
        </div>
        <div class="pro-hud-bot">
          <div><div class="pro-m-lbl">DISTANCE</div><div class="pro-m-val is-gold ps-km">0.00B km</div></div>
          <div><div class="pro-m-lbl">RANGE</div><div class="pro-m-val ps-au">1.0 AU</div></div>
          <div style="text-align:right"><div class="pro-m-lbl">YEAR</div><div class="pro-m-val ps-yr">1977</div></div>
        </div>`;
    }

    if (shot === "loupe_pro") {
      return `
        <div class="reticle-stage"><img class="reticle-img" src="${img}" alt="" style="filter:contrast(1.08) brightness(0.96) saturate(1.06)" /><canvas class="pro-canvas p-rays" width="${W}" height="${H}" style="z-index:6"></canvas></div>
        <div class="pro-top-scrim"></div><div class="pro-bot-scrim"></div>
        <div class="pro-head">
          ${sc.kicker ? `<div class="pro-kicker">${esc(sc.kicker)}</div>` : ""}
          <h1 class="pro-title" style="font-size:${44 * S}px">${buildProWords(sc.headline)}</h1>
          ${sc.subtext ? `<p class="pro-sub">${esc(sc.subtext)}</p>` : ""}
        </div>
        <svg class="reticle-svg" viewBox="0 0 ${W} ${H}">
          <g class="pl-outer" opacity="0">
            <circle r="${56 * S}" fill="none" stroke="rgba(230,194,128,0.88)" stroke-width="${1.2 * S}" stroke-dasharray="${14 * S} ${8 * S}"/>
            <circle r="${40 * S}" fill="none" stroke="rgba(244,241,234,0.42)" stroke-width="${0.9 * S}"/>
          </g>
          <g class="pl-ticks" opacity="0">
            <line x1="${-70 * S}" y1="0" x2="${-24 * S}" y2="0" stroke="#e6c280" stroke-width="${1.1 * S}"/>
            <line x1="${24 * S}" y1="0" x2="${70 * S}" y2="0" stroke="#e6c280" stroke-width="${1.1 * S}"/>
            <line x1="0" y1="${-70 * S}" x2="0" y2="${-24 * S}" stroke="#e6c280" stroke-width="${1.1 * S}"/>
            <line x1="0" y1="${24 * S}" x2="0" y2="${70 * S}" stroke="#e6c280" stroke-width="${1.1 * S}"/>
          </g>
          <circle class="pl-pulse" r="${10 * S}" fill="none" stroke="#e6c280" stroke-width="${1.4 * S}" opacity="0"/>
          <line class="pl-lead" stroke="rgba(230,194,128,0.72)" stroke-width="${1.1 * S}" opacity="0"/>
        </svg>
        <div class="pro-loupe" style="opacity:0"><img class="pro-loupe-img" src="${img}" alt="" /><div class="pro-loupe-glass"></div></div>
        <div class="pro-target-card" style="opacity:0">
          <div class="pro-target-tag">${esc(sc.reticleTag || "0.12 PIXELS WIDE")}</div>
          <div class="pro-target-name">${esc(sc.reticleLabel || "Planet Earth")}</div>
          ${sc.reticleSub ? `<div class="pro-target-sub">${esc(sc.reticleSub)}</div>` : ""}
        </div>
        <canvas class="pro-scope" width="${186 * S}" height="${58 * S}"></canvas>`;
    }

    if (shot === "signal_pro") {
      const items = (sc.items || []).slice(0, 4).map((raw, k) => parseTimelineItem(raw, k));
      return `
        <canvas class="pro-canvas p-cv" width="${W}" height="${H}"></canvas>
        <div class="pro-top-scrim"></div><div class="pro-bot-scrim"></div>
        <div class="pro-head">
          ${sc.kicker ? `<div class="pro-kicker">${esc(sc.kicker)}</div>` : ""}
          <h1 class="pro-title" style="font-size:${42 * S}px">${buildProWords(sc.headline)}</h1>
        </div>
        <div class="pro-sig-list">
          ${items.map((it, k) => `<div class="pro-sig-row" data-si="${k}">
            ${k === 2 && img ? `<img class="pro-sig-bgpic" src="${img}" alt="" />` : ""}
            <div class="pro-sig-yr">${esc(it.year)}</div>
            <div class="pro-sig-txt">${esc(it.desc)}</div>
          </div>`).join("")}
        </div>
        <div class="pro-sig-foot"><span>${esc(sc.timerLabel || "ONE-WAY LIGHT TIME")}</span><span class="pro-sig-timer">00:00:00</span></div>`;
    }

    if (shot === "compare_pro") {
      return `
        <canvas class="pro-canvas p-cv" width="${W}" height="${H}"></canvas>
        <div class="pro-top-scrim"></div><div class="pro-bot-scrim"></div>
        <div class="pro-head">
          ${sc.kicker ? `<div class="pro-kicker">${esc(sc.kicker)}</div>` : ""}
          <h1 class="pro-title" style="font-size:${43 * S}px">${buildProWords(sc.headline)}</h1>
          ${sc.subtext ? `<p class="pro-sub">${esc(sc.subtext)}</p>` : ""}
        </div>
        <div class="pro-cmp-frame">
          <img class="pro-cmp-img pc-pbd" src="${extra0 || img}" alt="" />
          <div class="pro-cmp-top"><img class="pro-cmp-img pc-earth" src="${img}" alt="" /></div>
          <div class="pro-cmp-bar"><div class="pro-cmp-diamond"></div></div>
          <div class="pro-cmp-tag" style="left:${12 * S}px">${esc(sc.labels?.[0] || "1972 · Apollo 17")}</div>
          <div class="pro-cmp-tag" style="right:${12 * S}px">${esc(sc.labels?.[1] || "1990 · 6B km")}</div>
        </div>
        <canvas class="pro-canvas p-cmp-ov" width="${W}" height="${H}" style="z-index:15;pointer-events:none"></canvas>
        <div class="pro-scale-readout">29,000 KM  ↔  6,000,000,000 KM</div>`;
    }

    // finale_pro
    return `
      <canvas class="pro-canvas p-cv" width="${W}" height="${H}"></canvas>
      <div class="pro-head is-center">
        <div style="height:${76 * S}px"></div>
        ${sc.kicker ? `<div class="pro-kicker" style="align-self:center;margin-bottom:${10 * S}px">${esc(sc.kicker)}</div>` : ""}
        <h1 class="pro-title pf-quote" style="font-size:${42 * S}px;line-height:1.18;max-width:88%">${buildProWords(sc.headline)}</h1>
        <div class="pf-rule" style="width:${96 * S}px;height:1.5px;background:linear-gradient(90deg,transparent,#e6c280,transparent);margin:${18 * S}px 0"></div>
        ${sc.subtext ? `<div style="font-family:'DM Serif Display',Georgia,serif;font-style:italic;font-size:${17 * S}px;color:rgba(230,194,128,0.88)">${esc(sc.subtext)}</div>` : ""}
      </div>`;
  }

  function updateProScene(el, sc, shot, localT, dur, W, H, S) {
    // Word-by-word masked reveal on titles
    el.querySelectorAll(".pro-win").forEach((w) => {
      const wp = clamp((localT - 0.08 - Number(w.dataset.pwi) * 0.068) / 0.48);
      w.style.transform = `translateY(${(1 - easeOutQuart(wp)) * 108}%)`;
      w.style.opacity = String(clamp(wp * 2.5));
    });

    if (shot === "flyby_pro") {
      const cv = el.querySelector(".p-cv");
      const ctx = cv.getContext("2d");
      drawObsidianBackdrop(ctx, W, H, localT, S, 4409, 1.35, true);
      const sunX = W * 0.80, sunY = H * 0.40;
      drawSunBloom(ctx, sunX, sunY, 13 * S, localT, S, true);

      // Subtle radio arc pulses from spacecraft dish toward Earth/Sun
      const vox = cueAt(sc, "voyager", 3.4);
      const slewP = easeInOutCubic(clamp((localT - (vox - 1.2)) / 2.2));
      const craft = el.querySelector(".pro-craft-img");
      if (craft) {
        const fx = Math.sin(localT * 0.85) * 14 * S;
        const fy = Math.cos(localT * 0.65) * 10 * S;
        const rot = lerp(-3.5, 4.2, slewP) + Math.sin(localT * 1.1) * 0.8;
        craft.style.transform = `translate(${fx}px, ${fy}px) scale(${lerp(0.96, 1.08, easeInOutCubic(localT / dur)).toFixed(3)}) rotate(${rot.toFixed(2)}deg)`;
      }

      // Draw expanding golden-ice radio rings + sightline directly on canvas!
      const dx = W * 0.30 + Math.sin(localT * 0.85) * 14 * S;
      const dy = H * 0.39 + Math.cos(localT * 0.65) * 10 * S;
      for (let r = 0; r < 3; r++) {
        const rp = (localT * 0.52 + r / 3) % 1;
        ctx.strokeStyle = `rgba(230, 194, 128, ${(1 - rp) * 0.36})`;
        ctx.lineWidth = 1.4 * S;
        ctx.beginPath(); ctx.arc(dx, dy, (46 + rp * 165) * S, -0.52, 0.52); ctx.stroke();
      }
      const sl = el.querySelector(".p-sight");
      if (sl) {
        sl.setAttribute("x1", (dx + 30 * S).toFixed(1)); sl.setAttribute("y1", (dy - 4 * S).toFixed(1));
        sl.setAttribute("x2", sunX.toFixed(1)); sl.setAttribute("y2", sunY.toFixed(1));
        sl.setAttribute("opacity", String(easeOutCubic(clamp((localT - vox + 0.5) / 0.7)) * 0.76));
        sl.setAttribute("stroke-dashoffset", String(-localT * 28 * S));
      }
      const st = el.querySelector(".pf-st");
      if (st) st.textContent = slewP < 0.15 ? "CRUISING" : slewP < 0.88 ? "SLEWING 180°" : "TARGET LOCKED";
    }

    if (shot === "solar_pro") {
      const cv = el.querySelector(".p-cv");
      const ctx = cv.getContext("2d");
      drawObsidianBackdrop(ctx, W, H, localT, S, 2026, 0.45, false);

      const p = clamp(localT / Math.max(0.5, dur - 0.15));
      const cx = W * 0.41 + Math.sin(localT * 0.5) * 6 * S;
      const cy = H * 0.56 + Math.cos(localT * 0.38) * 5 * S;
      const scale = lerp(1.06, 0.65, easeInOutCubic(clamp(p * 1.05))) + Math.sin(localT * 0.75) * 0.012;
      const tilt = 0.43 + Math.sin(localT * 0.32) * 0.02;
      const rot = -0.14 + Math.sin(localT * 0.22) * 0.025;

      // Solar-wind shockwaves
      for (let k = 0; k < 3; k++) {
        const wp = (localT * 0.26 + k / 3) % 1;
        ctx.strokeStyle = `rgba(230,194,128,${(1 - wp) * 0.12})`; ctx.lineWidth = 1.2 * S;
        ctx.beginPath(); ctx.ellipse(cx, cy, wp * 315 * S * scale, wp * 315 * S * scale * tilt, rot, 0, Math.PI * 2); ctx.stroke();
      }
      // Subtle asteroid belt
      const astRng = mulberry32(7711);
      for (let i = 0; i < 95; i++) {
        const r0 = (116 + astRng() * 22) * S * scale;
        const a0 = astRng() * Math.PI * 2 + localT * (0.08 + astRng() * 0.07);
        const ex = Math.cos(a0) * r0, ey = Math.sin(a0) * r0 * tilt;
        ctx.fillStyle = `rgba(218, 210, 196, ${(0.16 + astRng() * 0.32).toFixed(2)})`;
        ctx.fillRect(cx + ex * Math.cos(rot) - ey * Math.sin(rot), cy + ex * Math.sin(rot) + ey * Math.cos(rot), 1.4 * S, 1.4 * S);
      }

      const planets = [
        { name: "EARTH",   r: 68,  ang: 0.55, spd: 0.54, sz: 6.2, lit: "#9fd4ff", mid: "#3b82d6", dark: "#0a1c36", rim: "rgba(170,220,255,0.7)", lbl: true },
        { name: "MARS",    r: 96,  ang: 2.25, spd: 0.39, sz: 4.0, lit: "#f0a07a", mid: "#b95c3a", dark: "#2a120a" },
        { name: "JUPITER", r: 152, ang: -0.78,spd: 0.23, sz: 12.2,lit: "#f2dcc0", mid: "#b99268", dark: "#2e2012", lbl: true },
        { name: "SATURN",  r: 205, ang: 1.92, spd: 0.16, sz: 9.2, lit: "#f4e4bd", mid: "#c7a46c", dark: "#312412", ring: true, lbl: true },
        { name: "URANUS",  r: 254, ang: -2.15,spd: 0.12, sz: 6.2, lit: "#bce8f2", mid: "#63b3c7", dark: "#0f2e38" },
        { name: "NEPTUNE", r: 300, ang: -0.25,spd: 0.09, sz: 6.8, lit: "#9cbaff", mid: "#3f6ce0", dark: "#0a173d", rim: "rgba(140,180,255,0.55)", lbl: true },
      ];

      // Draw orbit paths + trailing wakes
      let earthPos = { x: cx, y: cy };
      const drawList = [];
      planets.forEach((pl) => {
        const rx = pl.r * S * scale, ry = rx * tilt;
        ctx.strokeStyle = pl.name === "EARTH" ? "rgba(198,220,240,0.42)" : pl.name === "NEPTUNE" ? "rgba(130,165,245,0.34)" : "rgba(255,255,255,0.10)";
        ctx.lineWidth = (pl.name === "EARTH" ? 1.3 : 0.9) * S;
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); ctx.stroke();

        const a = pl.ang + localT * pl.spd;
        // Orbit comet wake (fading arc behind planet!)
        ctx.strokeStyle = pl.lit; ctx.lineWidth = 1.6 * S;
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        for (let k = 0; k <= 12; k++) {
          const wa = a - (k / 12) * 0.45;
          const wx = cx + Math.cos(wa) * rx * Math.cos(rot) - Math.sin(wa) * ry * Math.sin(rot);
          const wy = cy + Math.cos(wa) * rx * Math.sin(rot) + Math.sin(wa) * ry * Math.cos(rot);
          if (k === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
        }
        ctx.stroke(); ctx.globalAlpha = 1;

        const px = cx + Math.cos(a) * rx * Math.cos(rot) - Math.sin(a) * ry * Math.sin(rot);
        const py = cy + Math.cos(a) * rx * Math.sin(rot) + Math.sin(a) * ry * Math.cos(rot);
        if (pl.name === "EARTH") earthPos = { x: px, y: py };
        drawList.push({ ...pl, px, py });
      });

      // Depth-sort planets by Y (back to front) with Sun centered
      drawList.filter((d) => d.py < cy).forEach((d) => {
        if (d.ring) {
          ctx.save(); ctx.translate(d.px, d.py); ctx.rotate(-0.32);
          ctx.strokeStyle = "rgba(230,194,128,0.62)"; ctx.lineWidth = 2.8 * S * scale;
          ctx.beginPath(); ctx.ellipse(0, 0, d.sz * 2.1 * S * scale, d.sz * 0.56 * S * scale, 0, Math.PI, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        drawShadedPlanet(ctx, d.px, d.py, Math.max(3 * S, d.sz * S * scale), cx, cy, d.lit, d.mid, d.dark, d.rim);
        if (d.ring) {
          ctx.save(); ctx.translate(d.px, d.py); ctx.rotate(-0.32);
          ctx.strokeStyle = "rgba(244,224,180,0.82)"; ctx.lineWidth = 2.6 * S * scale;
          ctx.beginPath(); ctx.ellipse(0, 0, d.sz * 2.1 * S * scale, d.sz * 0.56 * S * scale, 0, 0, Math.PI); ctx.stroke();
          ctx.restore();
        }
        if (d.lbl) {
          ctx.font = `700 ${9 * S}px 'JetBrains Mono', monospace`;
          ctx.fillStyle = d.name === "EARTH" ? "#e6c280" : "rgba(215,225,238,0.68)";
          ctx.fillText(d.name, d.px + (d.sz + 7) * S * scale, d.py + 3 * S);
        }
      });

      drawSunBloom(ctx, cx, cy, 13 * S * scale, localT, S, false);

      drawList.filter((d) => d.py >= cy).forEach((d) => {
        if (d.ring) {
          ctx.save(); ctx.translate(d.px, d.py); ctx.rotate(-0.32);
          ctx.strokeStyle = "rgba(230,194,128,0.62)"; ctx.lineWidth = 2.8 * S * scale;
          ctx.beginPath(); ctx.ellipse(0, 0, d.sz * 2.1 * S * scale, d.sz * 0.56 * S * scale, 0, Math.PI, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        drawShadedPlanet(ctx, d.px, d.py, Math.max(3 * S, d.sz * S * scale), cx, cy, d.lit, d.mid, d.dark, d.rim);
        if (d.ring) {
          ctx.save(); ctx.translate(d.px, d.py); ctx.rotate(-0.32);
          ctx.strokeStyle = "rgba(244,224,180,0.82)"; ctx.lineWidth = 2.6 * S * scale;
          ctx.beginPath(); ctx.ellipse(0, 0, d.sz * 2.1 * S * scale, d.sz * 0.56 * S * scale, 0, 0, Math.PI); ctx.stroke();
          ctx.restore();
        }
        if (d.lbl) {
          ctx.font = `700 ${9 * S}px 'JetBrains Mono', monospace`;
          ctx.fillStyle = d.name === "EARTH" ? "#e6c280" : "rgba(215,225,238,0.68)";
          ctx.fillText(d.name, d.px + (d.sz + 7) * S * scale, d.py + 3 * S);
        }
      });

      // Tapered golden-ice Voyager trajectory surging past Neptune!
      const vStart = { x: cx + Math.cos(0.55) * 68 * S * scale, y: cy + Math.sin(0.55) * 68 * S * scale * tilt };
      const vCtrl = { x: cx + 130 * S * scale, y: cy - 95 * S * scale };
      const vEnd = { x: Math.min(W - 58 * S, cx + 322 * S * scale), y: cy - 192 * S * scale };
      const bez = (u) => ({ x: (1 - u) * (1 - u) * vStart.x + 2 * (1 - u) * u * vCtrl.x + u * u * vEnd.x, y: (1 - u) * (1 - u) * vStart.y + 2 * (1 - u) * u * vCtrl.y + u * u * vEnd.y });
      const trP = easeOutCubic(clamp(p / 0.68));
      const tg = ctx.createLinearGradient(vStart.x, vStart.y, vEnd.x, vEnd.y);
      tg.addColorStop(0, "rgba(198,220,240,0.18)"); tg.addColorStop(0.55, "rgba(230,194,128,0.78)"); tg.addColorStop(1, "rgba(255,244,218,1)");
      ctx.strokeStyle = tg; ctx.lineWidth = 2.6 * S;
      ctx.beginPath();
      for (let k = 0; k <= 52; k++) { const pt = bez((k / 52) * trP); if (k === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); }
      ctx.stroke();

      for (let k = 0; k < 4; k++) {
        const pt = bez(((localT * 0.45 + k * 0.25) % 1) * trP);
        ctx.fillStyle = "rgba(255,246,225,0.92)"; ctx.beginPath(); ctx.arc(pt.x, pt.y, 2.2 * S, 0, Math.PI * 2); ctx.fill();
      }
      const voyPos = bez(trP);
      const lbT = cueAt(sc, "lookback", dur * 0.56);
      if (localT > lbT) {
        const lbP = easeOutCubic(clamp((localT - lbT) / 0.85));
        ctx.save(); ctx.setLineDash([4 * S, 5 * S]); ctx.lineDashOffset = -localT * 30 * S;
        ctx.strokeStyle = "rgba(230,194,128,0.88)"; ctx.lineWidth = 1.5 * S;
        ctx.beginPath(); ctx.moveTo(voyPos.x, voyPos.y); ctx.lineTo(lerp(voyPos.x, earthPos.x, lbP), lerp(voyPos.y, earthPos.y, lbP)); ctx.stroke();
        ctx.restore();
        if (lbP > 0.85) {
          const pp = (localT * 1.1) % 1;
          ctx.fillStyle = "#ffe6a8"; ctx.beginPath(); ctx.arc(lerp(voyPos.x, earthPos.x, pp), lerp(voyPos.y, earthPos.y, pp), 3.0 * S, 0, Math.PI * 2); ctx.fill();
          const rp = (localT * 1.4) % 1;
          ctx.strokeStyle = `rgba(230,194,128,${(1 - rp) * 0.85})`; ctx.lineWidth = 1.4 * S;
          ctx.beginPath(); ctx.arc(earthPos.x, earthPos.y, (8 + rp * 26) * S, 0, Math.PI * 2); ctx.stroke();
        }
      }

      // Voyager beacon + rotating radar wedge
      ctx.save(); ctx.translate(voyPos.x, voyPos.y);
      const sa = localT * 2.1;
      ctx.fillStyle = "rgba(230,194,128,0.16)"; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 32 * S, sa, sa + 0.68); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#fff8ea"; ctx.beginPath(); ctx.arc(0, 0, 2.8 * S, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#e6c280"; ctx.lineWidth = 1.4 * S; ctx.beginPath(); ctx.arc(0, 0, 6.2 * S, 0, Math.PI * 2); ctx.stroke();
      ctx.font = `700 ${9.5 * S}px 'JetBrains Mono', monospace`; ctx.fillStyle = "#f4f1ea";
      ctx.fillText("VOYAGER 1", -66 * S, -12 * S);
      ctx.restore();

      const kmEl = el.querySelector(".ps-km"), auEl = el.querySelector(".ps-au"), yrEl = el.querySelector(".ps-yr");
      if (kmEl) kmEl.textContent = `${(lerp(0, 6.0, trP) + Math.max(0, p - 0.68) * 0.08).toFixed(2)}B km`;
      if (auEl) auEl.textContent = `${(lerp(1.0, 40.5, trP) + Math.max(0, p - 0.68) * 0.35).toFixed(1)} AU`;
      if (yrEl) yrEl.textContent = String(Math.round(lerp(1977, 1990, trP)));
    }

    if (shot === "loupe_pro") {
      const imgEl = el.querySelector(".reticle-img");
      const fx = Number(sc.focusX ?? 0.5943), fy = Number(sc.focusY ?? 0.5192);
      const aspect = Number(sc.imgAspect || 1.01);
      const zp = easeInOutCubic(clamp(localT / Math.max(1.8, dur * 0.68)));
      const zoom = lerp(1.03, 2.45, zp) + (localT / dur) * 0.2;
      const lay = computeReticleLayout(W, H, aspect, fx, fy, zoom, W * 0.5 + Math.sin(localT * 0.7) * 7 * S, lerp(H * 0.52, H * 0.49, zp) + Math.cos(localT * 0.55) * 5 * S);
      if (imgEl) { imgEl.style.width = `${lay.cw}px`; imgEl.style.height = `${lay.ch}px`; imgEl.style.transform = `translate(${lay.tx}px, ${lay.ty}px)`; }

      const rcv = el.querySelector(".p-rays");
      if (rcv) {
        const rc = rcv.getContext("2d"); rc.clearRect(0, 0, W, H);
        for (let r = 0; r < 3; r++) {
          const rx = W * (0.28 + r * 0.22) + Math.sin(localT * (0.42 + r * 0.16) + r) * 34 * S, rw = (58 + r * 22) * S;
          const rg = rc.createLinearGradient(rx - rw, 0, rx + rw, H * 0.2);
          rg.addColorStop(0, "rgba(255,232,190,0)"); rg.addColorStop(0.5, `rgba(235,216,184,${(0.05 + 0.025 * Math.sin(localT * 1.4 + r)).toFixed(3)})`); rg.addColorStop(1, "rgba(255,232,190,0)");
          rc.fillStyle = rg; rc.beginPath(); rc.moveTo(rx - rw * 0.6, 0); rc.lineTo(rx + rw * 0.6, 0); rc.lineTo(rx + rw * 1.1 - 140 * S, H); rc.lineTo(rx - rw * 0.5 - 140 * S, H); rc.closePath(); rc.fill();
        }
        const srng = mulberry32(3131);
        for (let k = 0; k < 44; k++) {
          const sx = ((srng() * W + Math.sin(localT * 0.75 + k) * 14 * S) % W + W) % W;
          const sy = ((srng() * H - localT * (9 + (k % 3) * 8) * S) % H + H) % H;
          rc.fillStyle = `rgba(244,230,204,${(0.14 + 0.22 * Math.sin(localT * 2.8 + k)).toFixed(2)})`;
          rc.beginPath(); rc.arc(sx, sy, (0.65 + srng() * 1.3) * S, 0, Math.PI * 2); rc.fill();
        }
      }

      const scv = el.querySelector(".pro-scope");
      if (scv) {
        const sx = scv.getContext("2d"), sw = scv.width, sh = scv.height;
        sx.clearRect(0, 0, sw, sh);
        const peakU = (localT * 0.36) % 1;
        const fillG = sx.createLinearGradient(0, 0, 0, sh);
        fillG.addColorStop(0, "rgba(230,194,128,0.28)"); fillG.addColorStop(1, "rgba(230,194,128,0)");
        sx.beginPath(); sx.moveTo(0, sh);
        for (let x = 0; x <= sw; x += 2) {
          const u = x / sw;
          const y = sh * 0.80 - Math.exp(-Math.pow((u - peakU) * 15, 2)) * sh * 0.58 + Math.sin(u * 44 - localT * 11) * 2.4 * S;
          sx.lineTo(x, y);
        }
        sx.lineTo(sw, sh); sx.closePath(); sx.fillStyle = fillG; sx.fill();
        sx.strokeStyle = "#e6c280"; sx.lineWidth = 1.6 * S;
        sx.beginPath();
        for (let x = 0; x <= sw; x += 2) {
          const u = x / sw;
          const y = sh * 0.80 - Math.exp(-Math.pow((u - peakU) * 15, 2)) * sh * 0.58 + Math.sin(u * 44 - localT * 11) * 2.4 * S;
          if (x === 0) sx.moveTo(x, y); else sx.lineTo(x, y);
        }
        sx.stroke();
        sx.fillStyle = "rgba(218,226,238,0.68)"; sx.font = `700 ${7.2 * S}px 'JetBrains Mono', monospace`;
        sx.fillText("LUMINANCE · 226 / 255", 2 * S, 11 * S);
      }

      const eT = cueAt(sc, "earth", 1.8), pT = cueAt(sc, "pixel", 3.6);
      const lk = easeOutBack(clamp((localT - eT + 0.5) / 0.55));
      const outer = el.querySelector(".pl-outer"), ticks = el.querySelector(".pl-ticks"), pulse = el.querySelector(".pl-pulse"), lead = el.querySelector(".pl-lead");
      if (outer) { outer.setAttribute("transform", `translate(${lay.dotX.toFixed(1)},${lay.dotY.toFixed(1)}) rotate(${(localT * 16).toFixed(1)}) scale(${lerp(2.0, 1, lk).toFixed(3)})`); outer.setAttribute("opacity", String(clamp((localT - eT + 0.5) / 0.35))); }
      if (ticks) { ticks.setAttribute("transform", `translate(${lay.dotX.toFixed(1)},${lay.dotY.toFixed(1)}) scale(${lerp(1.5, 1, lk).toFixed(3)})`); ticks.setAttribute("opacity", String(clamp((localT - eT + 0.5) / 0.35))); }
      if (pulse && localT > eT) { const pp = ((localT - eT) * 0.85) % 1; pulse.setAttribute("cx", lay.dotX.toFixed(1)); pulse.setAttribute("cy", lay.dotY.toFixed(1)); pulse.setAttribute("r", String((10 + pp * 50) * S)); pulse.setAttribute("opacity", String((1 - pp) * 0.72)); }

      const loupe = el.querySelector(".pro-loupe"), lImg = el.querySelector(".pro-loupe-img");
      const lpShow = easeOutBack(clamp((localT - pT + 0.4) / 0.52));
      if (loupe && lImg) {
        const lr = 62 * S, lx = clamp(lay.dotX - 180 * S, 26 * S, W - lr * 2 - 26 * S), ly = clamp(lay.dotY - 175 * S, 190 * S, H * 0.44);
        loupe.style.left = `${lx}px`; loupe.style.top = `${ly}px`;
        loupe.style.transform = `scale(${lerp(0.6, 1, lpShow)})`; loupe.style.opacity = String(clamp((localT - pT + 0.4) / 0.25));
        const mag = 7.6, lcw = lay.cw * (mag / zoom), lch = lay.ch * (mag / zoom);
        lImg.style.width = `${lcw}px`; lImg.style.height = `${lch}px`; lImg.style.transform = `translate(${lr - fx * lcw}px,${lr - fy * lch}px)`;
        if (lead) { lead.setAttribute("x1", lay.dotX.toFixed(1)); lead.setAttribute("y1", lay.dotY.toFixed(1)); lead.setAttribute("x2", (lx + lr).toFixed(1)); lead.setAttribute("y2", (ly + lr * 2).toFixed(1)); lead.setAttribute("opacity", String(clamp((localT - pT + 0.2) / 0.3) * 0.75)); }
      }
      const card = el.querySelector(".pro-target-card");
      if (card) { const cp = easeOutQuart(clamp((localT - eT) / 0.45)); card.style.right = `${32 * S}px`; card.style.top = `${clamp(lay.dotY + 72 * S, H * 0.56, H * 0.67)}px`; card.style.transform = `translateY(${(1 - cp) * 14 * S}px)`; card.style.opacity = String(cp); }
    }

    if (shot === "signal_pro") {
      const cv = el.querySelector(".p-cv"), ctx = cv.getContext("2d");
      drawObsidianBackdrop(ctx, W, H, localT, S, 9901, 0.35, false);
      // Scrolling fine polar-grid drafting paper
      const gs = 46 * S, oy = (localT * 18 * S) % gs;
      ctx.strokeStyle = "rgba(255,255,255,0.032)"; ctx.lineWidth = 1;
      for (let gx = 0; gx <= W; gx += gs) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
      for (let gy = oy - gs; gy <= H + gs; gy += gs) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }

      const rx = W * 0.14, yTop = H * 0.25, yBot = H * 0.72;
      // Dual harmonic radio waves
      [ { amp: 11, freq: 24, spd: 7.2, al: 0.88, lw: 2.0 }, { amp: 6, freq: 38, spd: -5.4, al: 0.30, lw: 1.1 } ].forEach((wv) => {
        ctx.strokeStyle = `rgba(230,194,128,${wv.al})`; ctx.lineWidth = wv.lw * S;
        ctx.beginPath();
        for (let y = yTop; y <= yBot; y += 3.5 * S) {
          const u = (y - yTop) / (yBot - yTop);
          const wx = rx + Math.sin(u * wv.freq - localT * wv.spd) * wv.amp * S * Math.sin(u * Math.PI);
          if (y === yTop) ctx.moveTo(wx, y); else ctx.lineTo(wx, y);
        }
        ctx.stroke();
      });
      for (let k = 0; k < 2; k++) {
        const py = lerp(yTop, yBot, (localT * 0.42 + k * 0.5) % 1);
        const pg = ctx.createRadialGradient(rx, py, 0, rx, py, 28 * S);
        pg.addColorStop(0, "rgba(255,248,228,0.96)"); pg.addColorStop(0.35, "rgba(230,194,128,0.55)"); pg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(rx, py, 28 * S, 0, Math.PI * 2); ctx.fill();
      }
      // Spectrum micro-bars + smooth oscilloscope at bottom
      const oscY = H * 0.78, oscW = W - 76 * S, oscX = 38 * S;
      for (let b = 0; b < 32; b++) {
        const u = b / 31, bh = (4 + 14 * Math.abs(Math.sin(u * 9 - localT * 5.2)) * Math.sin(u * Math.PI)) * S;
        ctx.fillStyle = "rgba(230,194,128,0.28)";
        ctx.fillRect(oscX + u * oscW - 1.5 * S, oscY - bh * 0.5, 3 * S, bh);
      }
      ctx.strokeStyle = "#e6c280"; ctx.lineWidth = 1.6 * S;
      ctx.beginPath();
      for (let i = 0; i <= 84; i++) {
        const u = i / 84, wy = oscY + Math.sin(u * 24 - localT * 10) * 12 * S * Math.sin(u * Math.PI);
        if (i === 0) ctx.moveTo(oscX + u * oscW, wy); else ctx.lineTo(oscX + u * oscW, wy);
      }
      ctx.stroke();

      const waveU = (localT * 0.42) % 1;
      el.querySelectorAll(".pro-sig-row").forEach((row) => {
        const k = Number(row.dataset.si);
        const tp = easeOutQuart(clamp((localT - 0.16 - k * 0.34) / 0.48));
        row.style.transform = `translateX(${(1 - tp) * 28 * S}px)`; row.style.opacity = String(tp);
        const active = Math.abs(waveU - k / 3) < 0.22;
        row.classList.toggle("is-active", active);
        const my = lerp(yTop + 26 * S, yBot - 26 * S, k / 3);
        const rp = (localT * 0.72 + k * 0.28) % 1;
        ctx.strokeStyle = `rgba(230,194,128,${(1 - rp) * (active ? 0.85 : 0.38)})`; ctx.lineWidth = 1.4 * S;
        ctx.beginPath(); ctx.arc(rx, my, (7 + rp * 24) * S, 0, Math.PI * 2); ctx.stroke();
      });
      const tm = el.querySelector(".pro-sig-timer");
      if (tm) {
        const secs = Math.floor(lerp(0, 19800, clamp(localT / dur)));
        tm.textContent = [Math.floor(secs / 3600), Math.floor((secs % 3600) / 60), secs % 60].map((n) => String(n).padStart(2, "0")).join(":");
      }
    }

    if (shot === "compare_pro") {
      const cv = el.querySelector(".p-cv"), ctx = cv.getContext("2d");
      drawObsidianBackdrop(ctx, W, H, localT, S, 5150, 0.28, false);

      // Word-locked dramatic sweep: shows full Blue Marble, then sweeps across to Pale Blue Dot on "disappears"!
      const sweepMid = cueAt(sc, "disappears", dur * 0.52);
      const pct = localT < sweepMid - 0.9
        ? lerp(68, 76, 0.5 + 0.5 * Math.sin(localT * 1.1))
        : lerp(76, 22, easeInOutCubic(clamp((localT - (sweepMid - 0.9)) / 1.9))) + Math.sin(localT * 1.4) * 3.5;

      const top = el.querySelector(".pro-cmp-top"), bar = el.querySelector(".pro-cmp-bar");
      if (top && bar) { top.style.clipPath = `inset(0 ${100 - clamp(pct, 12, 88)}% 0 0)`; bar.style.left = `${clamp(pct, 12, 88)}%`; }
      const earth = el.querySelector(".pc-earth"), pbd = el.querySelector(".pc-pbd");
      if (earth) earth.style.transform = `scale(${(0.96 + 0.03 * Math.sin(localT * 0.7)).toFixed(3)}) rotate(${(localT * 2.2).toFixed(2)}deg)`;
      if (pbd) pbd.style.transform = `scale(${(1.0 + 0.06 * Math.sin(localT * 0.6)).toFixed(3)})`;

      // Depth-sorted atmospheric glow + satellite orbit rings
      const oc = el.querySelector(".p-cmp-ov"), octx = oc.getContext("2d");
      octx.clearRect(0, 0, W, H);
      const cx = W * 0.5, cy = H * 0.52 + 27.7 * S;
      const splitX = cx - 234 * S + 468 * S * (clamp(pct, 12, 88) / 100);
      octx.save(); octx.beginPath(); octx.rect(cx - 234 * S, cy - 234 * S, Math.max(0, splitX - (cx - 234 * S)), 468 * S); octx.clip();
      const limb = octx.createRadialGradient(cx, cy, 150 * S, cx, cy, 186 * S);
      limb.addColorStop(0, "rgba(110,175,255,0)"); limb.addColorStop(0.55, "rgba(130,192,255,0.22)"); limb.addColorStop(1, "rgba(110,175,255,0)");
      octx.fillStyle = limb; octx.beginPath(); octx.arc(cx, cy, 186 * S, 0, Math.PI * 2); octx.fill();
      const rO = 192 * S, ra = localT * 0.75;
      octx.strokeStyle = "rgba(230,194,128,0.48)"; octx.lineWidth = 1.2 * S;
      octx.beginPath(); octx.ellipse(cx, cy, rO, rO * 0.32, -0.3, 0, Math.PI * 2); octx.stroke();
      const sx = cx + Math.cos(ra) * rO * Math.cos(-0.3) - Math.sin(ra) * rO * 0.32 * Math.sin(-0.3);
      const sy = cy + Math.cos(ra) * rO * Math.sin(-0.3) + Math.sin(ra) * rO * 0.32 * Math.cos(-0.3);
      octx.fillStyle = "#fff8ea"; octx.beginPath(); octx.arc(sx, sy, 3.6 * S, 0, Math.PI * 2); octx.fill();
      octx.restore();
    }

    if (shot === "finale_pro") {
      const cv = el.querySelector(".p-cv"), ctx = cv.getContext("2d");
      drawObsidianBackdrop(ctx, W, H, localT, S, 1994, 0.16, false);

      // Rotating volumetric warm-gold sunbeam
      const ba = 0.22 + Math.sin(localT * 0.35) * 0.04;
      ctx.save(); ctx.translate(W * 0.5, H * 0.46); ctx.rotate(ba);
      const bw = (155 + Math.sin(localT * 0.85) * 24) * S;
      const g = ctx.createLinearGradient(-bw, 0, bw, 0);
      g.addColorStop(0, "rgba(230,194,128,0)"); g.addColorStop(0.32, "rgba(198,220,240,0.06)");
      g.addColorStop(0.5, "rgba(255,232,188,0.18)"); g.addColorStop(0.68, "rgba(198,220,240,0.06)"); g.addColorStop(1, "rgba(230,194,128,0)");
      ctx.fillStyle = g; ctx.fillRect(-bw, -H * 0.9, bw * 2, H * 1.8);
      ctx.restore();

      // Depth-of-field dust motes (far pinpoints + near soft golden bokeh specks!)
      const rng = mulberry32(6060);
      for (let i = 0; i < 165; i++) {
        const near = i % 11 === 0;
        const px = ((rng() * W + (rng() - 0.5) * 26 * S * localT + Math.sin(localT * (0.7 + rng()) + i) * 18 * S) % W + W) % W;
        const py = ((rng() * H - (10 + rng() * (near ? 32 : 18)) * S * localT) % H + H) % H;
        const perp = Math.abs((px - W * 0.5) * Math.cos(ba) + (py - H * 0.46) * Math.sin(ba));
        const inB = clamp(1 - perp / (135 * S), 0, 1);
        const al = (0.07 + inB * 0.72) * (0.7 + 0.3 * Math.sin(localT * 3.0 + i));
        if (near) {
          const mg = ctx.createRadialGradient(px, py, 0, px, py, 7.5 * S);
          mg.addColorStop(0, `rgba(255,236,196,${(al * 0.55).toFixed(3)})`); mg.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(px, py, 7.5 * S, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = inB > 0.35 ? `rgba(255,238,200,${al.toFixed(2)})` : `rgba(198,220,240,${(al * 0.75).toFixed(2)})`;
          ctx.beginPath(); ctx.arc(px, py, (0.8 + rng() * 1.6 + inB * 1.0) * S, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Tiny pale blue Earth globe pulsing serenely above the quote
      const ex = W * 0.5, ey = H * 0.30 + Math.sin(localT * 1.05) * 5 * S;
      for (let k = 0; k < 2; k++) {
        const rp = (localT * 0.44 + k * 0.5) % 1;
        ctx.strokeStyle = `rgba(198,220,240,${(1 - rp) * 0.40})`; ctx.lineWidth = 1.2 * S;
        ctx.beginPath(); ctx.arc(ex, ey, (6 + rp * 48) * S, 0, Math.PI * 2); ctx.stroke();
      }
      const eg = ctx.createRadialGradient(ex, ey, 0, ex, ey, 22 * S);
      eg.addColorStop(0, "rgba(230,244,255,1)"); eg.addColorStop(0.28, "rgba(150,202,240,0.72)"); eg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, ey, 22 * S, 0, Math.PI * 2); ctx.fill();
      const rule = el.querySelector(".pf-rule");
      if (rule) rule.style.transform = `scaleX(${easeOutExpo(clamp((localT - 0.55) / 0.85))})`;
    }
  }

  const PRO_SHOTS = new Set(["flyby_pro", "solar_pro", "loupe_pro", "signal_pro", "compare_pro", "finale_pro"]);
  window.CinemaPro = { PRO_SHOTS, buildProScene, updateProScene };
})();
