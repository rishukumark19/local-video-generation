/* Topic-agnostic continuous Canvas2D procedural motion-graphics primitives (Cinema v5) */
(function () {
  const { clamp, lerp, easeOutCubic, easeOutBack, easeInOutCubic, mulberry32, computeReticleLayout } = window.CinemaUtils;

  const DEFAULT_RINGS = [
    { name: "EARTH",   r: 68,  ang: 0.55,  spd: 0.52, size: 5.5, col: "#5cb8ff", glow: true, label: true },
    { name: "MARS",    r: 96,  ang: 2.25,  spd: 0.38, size: 3.6, col: "#d97757" },
    { name: "JUPITER", r: 152, ang: -0.78, spd: 0.22, size: 11,  col: "#d8b48c", label: true },
    { name: "SATURN",  r: 205, ang: 1.92,  spd: 0.16, size: 8.5, col: "#e6cfa0", ring: true, label: true },
    { name: "URANUS",  r: 254, ang: -2.15, spd: 0.12, size: 5.8, col: "#89d4e8" },
    { name: "NEPTUNE", r: 300, ang: -0.25, spd: 0.09, size: 6.2, col: "#4a78ff", label: true },
  ];

  // 1. radial_system (alias: solar) — orbital / network / supply-chain radial flow simulation
  function drawRadialSystem(canvas, sc, localT, dur, W, H, S, accentRgb) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const [ar, ag, ab] = accentRgb;
    const opts = sc.system || sc.solar || {};
    const rings = Array.isArray(opts.rings) && opts.rings.length ? opts.rings : DEFAULT_RINGS;
    const p = clamp(localT / Math.max(0.5, dur - 0.15));

    const pulse = 0.5 + 0.5 * Math.sin(localT * 1.1);
    const bg = ctx.createRadialGradient(W * 0.45, H * 0.54, 0, W * 0.5, H * 0.52, Math.max(W, H) * 0.85);
    bg.addColorStop(0, `rgba(14, 26, 46, ${0.95 + pulse * 0.05})`);
    bg.addColorStop(0.55, "#050912"); bg.addColorStop(1, "#020307");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    const rng = mulberry32(2026);
    for (let i = 0; i < 165; i++) {
      const spd = 6 + (i % 4) * 5;
      const sx = (((rng() * W - localT * spd * S) % W) + W) % W;
      const sy = rng() * H;
      const al = 0.20 + rng() * 0.65 * (0.65 + 0.35 * Math.sin(localT * 3.1 + i * 1.7));
      ctx.fillStyle = i % 9 === 0 ? `rgba(180,220,255,${al})` : `rgba(255,255,255,${al})`;
      ctx.beginPath(); ctx.arc(sx, sy, (0.45 + rng() * 1.35) * S, 0, Math.PI * 2); ctx.fill();
    }

    const cx = W * 0.40 + Math.sin(localT * 0.55) * 6 * S;
    const cy = H * 0.56 + Math.cos(localT * 0.42) * 5 * S;
    const scale = lerp(1.04, 0.65, easeInOutCubic(clamp(p * 1.05))) + Math.sin(localT * 0.8) * 0.015;
    const tilt = 0.44 + Math.sin(localT * 0.38) * 0.025;
    const rot = -0.14 + Math.sin(localT * 0.26) * 0.03;

    for (let rIdx = 0; rIdx < 3; rIdx++) {
      const wp = (localT * 0.28 + rIdx / 3) % 1;
      const wr = wp * 315 * S * scale;
      ctx.strokeStyle = `rgba(${ar},${ag},${ab},${(1 - wp) * 0.14})`;
      ctx.lineWidth = (1.5 - wp * 0.8) * S;
      ctx.beginPath(); ctx.ellipse(cx, cy, wr, wr * tilt, rot, 0, Math.PI * 2); ctx.stroke();
    }

    if (opts.showBelt !== false) {
      const astRng = mulberry32(7711);
      for (let i = 0; i < 85; i++) {
        const arad = (118 + astRng() * 20) * S * scale;
        const aang = astRng() * Math.PI * 2 + localT * (0.09 + astRng() * 0.08);
        const ex0 = Math.cos(aang) * arad, ey0 = Math.sin(aang) * arad * tilt;
        ctx.fillStyle = `rgba(180,195,220,${(0.18 + astRng() * 0.32).toFixed(2)})`;
        ctx.fillRect(cx + ex0 * Math.cos(rot) - ey0 * Math.sin(rot), cy + ex0 * Math.sin(rot) + ey0 * Math.cos(rot), 1.5 * S, 1.5 * S);
      }
    }

    const coreR = (14 + Math.sin(localT * 3.0) * 1.4) * S * scale;
    const centerHex = opts.centerColor || "255,212,120";
    const sg = ctx.createRadialGradient(cx, cy, coreR * 0.12, cx, cy, coreR * 5.2);
    sg.addColorStop(0, "rgba(255,252,230,1)"); sg.addColorStop(0.18, `rgba(${centerHex},0.88)`);
    sg.addColorStop(0.42, `rgba(${centerHex},0.20)`); sg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(cx, cy, coreR * 5.2, 0, Math.PI * 2); ctx.fill();

    let focusPos = { x: cx, y: cy };
    rings.forEach((pl, idx) => {
      const rx = (pl.r || 68 + idx * 45) * S * scale;
      const ry = rx * tilt;
      ctx.strokeStyle = pl.glow ? `rgba(${ar},${ag},${ab},0.52)` : "rgba(255,255,255,0.14)";
      ctx.lineWidth = (pl.glow ? 1.5 : 1) * S;
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); ctx.stroke();

      const a = (pl.ang ?? idx * 1.1) + localT * (pl.spd ?? 0.25);
      const ex0 = Math.cos(a) * rx, ey0 = Math.sin(a) * ry;
      const px = cx + ex0 * Math.cos(rot) - ey0 * Math.sin(rot);
      const py = cy + ex0 * Math.sin(rot) + ey0 * Math.cos(rot);
      if (idx === 0 || pl.glow) focusPos = { x: px, y: py };

      if (pl.ring) {
        ctx.save(); ctx.translate(px, py); ctx.rotate(-0.35 + Math.sin(localT * 1.4) * 0.08);
        ctx.strokeStyle = "rgba(235,214,168,0.74)"; ctx.lineWidth = 2.4 * S * scale;
        ctx.beginPath(); ctx.ellipse(0, 0, pl.size * 2.2 * S * scale, pl.size * 0.65 * S * scale, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      if (pl.glow) {
        const bp = (localT * 0.85) % 1;
        ctx.strokeStyle = `rgba(${ar},${ag},${ab},${(1 - bp) * 0.55})`;
        ctx.lineWidth = 1.4 * S;
        ctx.beginPath(); ctx.arc(px, py, ((pl.size || 5) * scale + bp * 22) * S, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = pl.col || "#7dd3fc";
      ctx.beginPath(); ctx.arc(px, py, Math.max(2.6 * S, (pl.size || 5) * S * scale), 0, Math.PI * 2); ctx.fill();
      if (pl.label && pl.name) {
        ctx.font = `700 ${9.5 * S}px 'JetBrains Mono', monospace`;
        ctx.fillStyle = pl.glow ? `rgba(${ar},${ag},${ab},0.96)` : "rgba(255,255,255,0.68)";
        ctx.fillText(pl.name, px + ((pl.size || 5) + 6) * S * scale, py + 3 * S);
      }
    });

    ctx.fillStyle = "#fff9e6";
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(4 * S, coreR * 0.62), 0, Math.PI * 2); ctx.fill();

    const firstR = (rings[0]?.r || 68) * S * scale;
    const firstA = rings[0]?.ang ?? 0.55;
    const vStart = { x: cx + Math.cos(firstA) * firstR, y: cy + Math.sin(firstA) * firstR * tilt };
    const vCtrl = { x: cx + 130 * S * scale, y: cy - 95 * S * scale };
    const vEnd = { x: Math.min(W - 58 * S, cx + 325 * S * scale), y: cy - 195 * S * scale };
    const bez = (t) => ({
      x: (1 - t) * (1 - t) * vStart.x + 2 * (1 - t) * t * vCtrl.x + t * t * vEnd.x,
      y: (1 - t) * (1 - t) * vStart.y + 2 * (1 - t) * t * vCtrl.y + t * t * vEnd.y,
    });

    const travelP = easeOutCubic(clamp(p / 0.68));
    ctx.setLineDash([4 * S, 6 * S]); ctx.lineDashOffset = -localT * 28 * S;
    ctx.strokeStyle = "rgba(255,255,255,0.20)"; ctx.lineWidth = 1.5 * S;
    ctx.beginPath(); ctx.moveTo(vStart.x, vStart.y); ctx.quadraticCurveTo(vCtrl.x, vCtrl.y, vEnd.x, vEnd.y); ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = `rgb(${ar},${ag},${ab})`; ctx.lineWidth = 2.6 * S;
    ctx.beginPath();
    for (let i = 0; i <= 52; i++) {
      const pt = bez((i / 52) * travelP);
      if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();

    for (let k = 0; k < 4; k++) {
      const pt = bez(((localT * 0.48 + k * 0.25) % 1) * travelP);
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath(); ctx.arc(pt.x, pt.y, 2.8 * S, 0, Math.PI * 2); ctx.fill();
    }

    const voyPos = bez(travelP);
    if (opts.showLookback !== false && p > 0.45) {
      const lbP = easeOutCubic(clamp((p - 0.45) / 0.20));
      const tx = lerp(voyPos.x, focusPos.x, lbP), ty = lerp(voyPos.y, focusPos.y, lbP);
      ctx.save(); ctx.setLineDash([5 * S, 5 * S]); ctx.lineDashOffset = -localT * 36 * S;
      ctx.strokeStyle = "rgba(255,224,130,0.90)"; ctx.lineWidth = 1.8 * S;
      ctx.beginPath(); ctx.moveTo(voyPos.x, voyPos.y); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.restore();
      if (lbP > 0.85) {
        const pp = (localT * 1.1) % 1;
        ctx.fillStyle = "#ffe082";
        ctx.beginPath(); ctx.arc(lerp(voyPos.x, focusPos.x, pp), lerp(voyPos.y, focusPos.y, pp), 3.6 * S, 0, Math.PI * 2); ctx.fill();
        const rp = (localT * 1.5) % 1;
        ctx.strokeStyle = `rgba(255,224,130,${(1 - rp) * 0.9})`; ctx.lineWidth = 1.8 * S;
        ctx.beginPath(); ctx.arc(focusPos.x, focusPos.y, (8 + rp * 28) * S, 0, Math.PI * 2); ctx.stroke();
      }
    }

    ctx.save(); ctx.translate(voyPos.x, voyPos.y);
    const sweepA = localT * 2.2;
    ctx.fillStyle = `rgba(${ar},${ag},${ab},0.16)`;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 32 * S, sweepA, sweepA + 0.72); ctx.closePath(); ctx.fill();
    const vg = ctx.createRadialGradient(0, 0, 0, 0, 0, 22 * S);
    vg.addColorStop(0, `rgba(${ar},${ag},${ab},0.72)`); vg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = vg; ctx.beginPath(); ctx.arc(0, 0, 22 * S, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2 * S; ctx.beginPath(); ctx.arc(0, 0, 4.5 * S, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, 0, 2 * S, 0, Math.PI * 2); ctx.fill();
    ctx.font = `700 ${10 * S}px 'JetBrains Mono', monospace`;
    ctx.fillStyle = "#fff"; ctx.fillText(opts.probeLabel || "VOYAGER 1", -68 * S, -12 * S);
    ctx.restore();

    const hud = canvas.parentElement.querySelector(".solar-hud");
    if (hud) {
      const km = lerp(Number(opts.fromKm ?? 0), Number(opts.toKm ?? 6.0), travelP) + Math.max(0, p - 0.68) * 0.08;
      const au = lerp(Number(opts.fromAu ?? 1.0), Number(opts.toAu ?? 40.5), travelP) + Math.max(0, p - 0.68) * 0.4;
      const yr = Math.round(lerp(Number(opts.fromYear ?? 1977), Number(opts.toYear ?? 1990), travelP));
      hud.querySelector(".v-dist").textContent = `${km.toFixed(2)}${opts.unitA ?? "B km"}`;
      hud.querySelector(".v-au").textContent = `${au.toFixed(1)}${opts.unitB ?? " AU"}`;
      hud.querySelector(".v-yr").textContent = String(yr);
    }
  }

  // 2. craft_flyby (alias: voyager_flight) — articulated spacecraft/probe deep-space flight
  function drawCraftFlyby(canvas, sc, localT, dur, W, H, S, accentRgb) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const [ar, ag, ab] = accentRgb;
    const opts = sc.flyby || {};

    const bg = ctx.createRadialGradient(W * 0.72, H * 0.28, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.9);
    bg.addColorStop(0, "#10213d"); bg.addColorStop(0.45, "#060c18"); bg.addColorStop(1, "#020408");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    for (let k = 0; k < 4; k++) {
      const nx = ((W * (0.2 + k * 0.28) - localT * (14 + k * 6) * S) % (W + 300 * S) + (W + 300 * S)) % (W + 300 * S) - 150 * S;
      const ny = H * (0.24 + (k % 3) * 0.22) + Math.sin(localT * 0.5 + k) * 18 * S;
      const ng = ctx.createRadialGradient(nx, ny, 0, nx, ny, 210 * S);
      ng.addColorStop(0, k % 2 === 0 ? `rgba(${ar},${ag},${ab},0.10)` : "rgba(95,115,215,0.08)");
      ng.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = ng; ctx.beginPath(); ctx.arc(nx, ny, 210 * S, 0, Math.PI * 2); ctx.fill();
    }

    const rng = mulberry32(4409);
    for (let i = 0; i < 150; i++) {
      const layer = i % 3;
      const spd = (layer === 0 ? 18 : layer === 1 ? 52 : 118) * S;
      const sx = ((rng() * W - localT * spd) % W + W) % W;
      const sy = ((rng() * H + localT * spd * 0.22) % H + H) % H;
      const al = (layer === 0 ? 0.28 : layer === 1 ? 0.52 : 0.85) * (0.75 + 0.25 * Math.sin(localT * 3 + i));
      ctx.strokeStyle = `rgba(255,255,255,${al.toFixed(2)})`;
      ctx.lineWidth = (layer === 2 ? 1.5 : 1.0) * S;
      const tail = layer === 2 ? 14 * S : layer === 1 ? 5 * S : 1.5 * S;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + tail, sy - tail * 0.22); ctx.stroke();
    }

    const sunX = W * 0.80, sunY = H * 0.44;
    if (opts.showTargetSun !== false) {
      const sunPulse = 1 + Math.sin(localT * 2.2) * 0.08;
      const sunG = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 72 * S * sunPulse);
      sunG.addColorStop(0, "rgba(255,252,235,0.95)"); sunG.addColorStop(0.15, "rgba(255,218,140,0.45)"); sunG.addColorStop(1, "rgba(255,180,80,0)");
      ctx.fillStyle = sunG; ctx.beginPath(); ctx.arc(sunX, sunY, 72 * S * sunPulse, 0, Math.PI * 2); ctx.fill();
      const flG = ctx.createLinearGradient(sunX - 130 * S, sunY, sunX + 130 * S, sunY);
      flG.addColorStop(0, "rgba(255,230,170,0)"); flG.addColorStop(0.5, "rgba(255,240,200,0.55)"); flG.addColorStop(1, "rgba(255,230,170,0)");
      ctx.strokeStyle = flG; ctx.lineWidth = 1.6 * S;
      ctx.beginPath(); ctx.moveTo(sunX - 130 * S, sunY); ctx.lineTo(sunX + 130 * S, sunY); ctx.stroke();
    }

    const vx = W * 0.42 + Math.sin(localT * 0.9) * 14 * S;
    const vy = H * 0.41 + Math.cos(localT * 0.72) * 12 * S;
    const slewP = easeInOutCubic(clamp((localT - 1.2) / Math.max(1.5, dur * 0.45)));
    const craftRot = lerp(-0.22, 0.14, slewP) + Math.sin(localT * 1.1) * 0.02;

    ctx.save(); ctx.translate(vx, vy); ctx.rotate(craftRot);
    const scV = 1.12 * S;
    for (let r = 0; r < 3; r++) {
      const rp = (localT * 0.55 + r / 3) % 1;
      ctx.strokeStyle = `rgba(${ar},${ag},${ab},${(1 - rp) * 0.42})`; ctx.lineWidth = 1.8 * S;
      ctx.beginPath(); ctx.arc(0, 0, (44 + rp * 155) * scV, -0.55, 0.55); ctx.stroke();
    }
    ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 2.6 * scV;
    ctx.beginPath(); ctx.moveTo(-18 * scV, -8 * scV); ctx.lineTo(-168 * scV, -86 * scV); ctx.stroke();
    ctx.strokeStyle = "#cbd5e1"; ctx.lineWidth = 1.1 * scV;
    for (let k = 1; k <= 9; k++) {
      const t0 = k / 10, x1 = lerp(-18, -168, t0) * scV, y1 = lerp(-8, -86, t0) * scV;
      ctx.beginPath(); ctx.moveTo(x1, y1 - 5 * scV); ctx.lineTo(x1, y1 + 5 * scV); ctx.stroke();
    }
    ctx.strokeStyle = "rgba(226,232,240,0.68)"; ctx.lineWidth = 1.4 * scV;
    ctx.beginPath(); ctx.moveTo(-24 * scV, 20 * scV); ctx.lineTo(-132 * scV, 96 * scV); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-18 * scV, 28 * scV); ctx.lineTo(-96 * scV, 128 * scV); ctx.stroke();
    ctx.fillStyle = "#334155"; ctx.fillRect(-58 * scV, 28 * scV, 42 * scV, 14 * scV);
    ctx.fillStyle = `rgba(255,168,60,${0.65 + 0.35 * Math.sin(localT * 6)})`;
    ctx.beginPath(); ctx.arc(-52 * scV, 35 * scV, 4.2 * scV, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1e293b"; ctx.fillRect(-38 * scV, -22 * scV, 44 * scV, 44 * scV);
    ctx.fillStyle = "#d4af37"; ctx.fillRect(-30 * scV, -14 * scV, 24 * scV, 28 * scV);
    ctx.fillStyle = `rgba(255,245,190,${0.25 + 0.35 * Math.abs(Math.sin(localT * 1.8))})`;
    ctx.fillRect(-30 * scV, (-14 + ((localT * 14) % 28)) * scV, 24 * scV, 5 * scV);

    ctx.save(); ctx.translate(-32 * scV, -28 * scV); ctx.rotate(lerp(-0.9, 0.38, slewP));
    ctx.strokeStyle = "#cbd5e1"; ctx.lineWidth = 2.4 * scV;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -34 * scV); ctx.stroke();
    ctx.fillStyle = "#f8fafc"; ctx.fillRect(-10 * scV, -46 * scV, 20 * scV, 14 * scV);
    const camReady = slewP > 0.72;
    ctx.fillStyle = camReady ? `rgb(${ar},${ag},${ab})` : "#38bdf8";
    ctx.beginPath(); ctx.arc(10 * scV, -39 * scV, (camReady ? 4.2 + Math.sin(localT * 8) : 2.8) * scV, 0, Math.PI * 2); ctx.fill();
    if (slewP > 0.65 && opts.showTargetSun !== false) {
      ctx.restore(); ctx.save();
      ctx.setLineDash([4 * S, 6 * S]); ctx.lineDashOffset = -localT * 26 * S;
      ctx.strokeStyle = `rgba(255,224,130,${((slewP - 0.65) / 0.35) * 0.75})`; ctx.lineWidth = 1.6 * S;
      ctx.beginPath(); ctx.moveTo(-22 * scV, -66 * scV); ctx.lineTo(sunX - vx, sunY - vy); ctx.stroke();
    }
    ctx.restore();

    ctx.save(); ctx.scale(0.55, 1.0);
    const dishG = ctx.createLinearGradient(-50 * scV, -70 * scV, 50 * scV, 70 * scV);
    dishG.addColorStop(0, "#fff"); dishG.addColorStop(0.65, "#cbd5e1"); dishG.addColorStop(1, "#64748b");
    ctx.fillStyle = dishG; ctx.beginPath(); ctx.arc(24 * scV, 0, 74 * scV, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(${ar},${ag},${ab},0.45)`; ctx.lineWidth = 2.5 * scV; ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = "#475569"; ctx.lineWidth = 2 * scV;
    ctx.beginPath(); ctx.moveTo(14 * scV, -52 * scV); ctx.lineTo(52 * scV, 0); ctx.lineTo(14 * scV, 52 * scV); ctx.stroke();
    ctx.fillStyle = "#e2e8f0"; ctx.beginPath(); ctx.arc(52 * scV, 0, 4.5 * scV, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    const hud = canvas.parentElement.querySelector(".flight-hud");
    if (hud) {
      hud.querySelector(".fh-yaw").textContent = `${Math.round(lerp(0, Number(opts.slewDeg ?? 180), slewP))}°`;
      hud.querySelector(".fh-st").textContent = slewP < 0.15 ? (opts.statusStart || "CRUISING") : slewP < 0.85 ? (opts.statusMid || "SLEWING CAM") : (opts.statusEnd || "TARGET LOCKED");
    }
  }

  // 3. signal_timeline (alias: signal_beam) — continuous carrier wave timeline
  function drawSignalTimeline(canvas, sc, localT, dur, W, H, S, accentRgb) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const [ar, ag, ab] = accentRgb;
    const p = clamp(localT / Math.max(1, dur));

    const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.82);
    bg.addColorStop(0, "#0b182c"); bg.addColorStop(0.6, "#040810"); bg.addColorStop(1, "#020408");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    const gridSp = 44 * S, offY = (localT * 22 * S) % gridSp;
    ctx.strokeStyle = "rgba(255,255,255,0.045)"; ctx.lineWidth = 1;
    for (let gx = 0; gx <= W; gx += gridSp) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke(); }
    for (let gy = offY - gridSp; gy <= H + gridSp; gy += gridSp) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }

    const rng = mulberry32(9901);
    for (let i = 0; i < 95; i++) {
      const sx = rng() * W, sy = (rng() * H + localT * (10 + (i % 3) * 14) * S) % H;
      ctx.fillStyle = `rgba(255,255,255,${(0.2 + rng() * 0.45).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(sx, sy, (0.5 + rng() * 1.1) * S, 0, Math.PI * 2); ctx.fill();
    }

    const rx = W * 0.16, yTop = H * 0.28, yBot = H * 0.72;
    ctx.strokeStyle = `rgba(${ar},${ag},${ab},0.22)`; ctx.lineWidth = 2 * S;
    ctx.beginPath(); ctx.moveTo(rx, yTop); ctx.lineTo(rx, yBot); ctx.stroke();

    ctx.strokeStyle = `rgba(${ar},${ag},${ab},0.85)`; ctx.lineWidth = 2.2 * S;
    ctx.beginPath();
    for (let y = yTop; y <= yBot; y += 4 * S) {
      const u = (y - yTop) / (yBot - yTop);
      const wx = rx + Math.sin(u * 26 - localT * 7.5) * (10 * S * Math.sin(u * Math.PI));
      if (y === yTop) ctx.moveTo(wx, y); else ctx.lineTo(wx, y);
    }
    ctx.stroke();

    for (let k = 0; k < 2; k++) {
      const py = lerp(yTop, yBot, (localT * 0.42 + k * 0.5) % 1);
      const pg = ctx.createRadialGradient(rx, py, 0, rx, py, 26 * S);
      pg.addColorStop(0, "rgba(255,255,255,0.95)"); pg.addColorStop(0.35, `rgba(${ar},${ag},${ab},0.65)`); pg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(rx, py, 26 * S, 0, Math.PI * 2); ctx.fill();
    }

    const oscY = H * 0.775, oscW = W - 76 * S, oscX = 38 * S;
    ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(oscX, oscY); ctx.lineTo(oscX + oscW, oscY); ctx.stroke();
    ctx.strokeStyle = `rgb(${ar},${ag},${ab})`; ctx.lineWidth = 2 * S;
    ctx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const u = i / 80, env = Math.sin(u * Math.PI);
      const wy = oscY + (Math.sin(u * 22 - localT * 11) * 14 + Math.sin(u * 47 + localT * 6) * 5) * env * S;
      if (i === 0) ctx.moveTo(oscX + u * oscW, wy); else ctx.lineTo(oscX + u * oscW, wy);
    }
    ctx.stroke();

    const items = (sc.items || []).slice(0, 4);
    items.forEach((_, k) => {
      const my = lerp(yTop + 26 * S, yBot - 26 * S, k / Math.max(1, items.length - 1));
      const rp = (localT * 0.7 + k * 0.27) % 1;
      ctx.strokeStyle = `rgba(${ar},${ag},${ab},${(1 - rp) * 0.65})`; ctx.lineWidth = 1.5 * S;
      ctx.beginPath(); ctx.arc(rx, my, (8 + rp * 24) * S, 0, Math.PI * 2); ctx.stroke();
    });

    const hud = canvas.parentElement.querySelector(".sig-timer");
    if (hud) {
      const maxSec = Number(sc.timerToSec ?? 19800);
      const secs = Math.floor(lerp(0, maxSec, p));
      hud.textContent = [Math.floor(secs / 3600), Math.floor((secs % 3600) / 60), secs % 60]
        .map((n) => String(n).padStart(2, "0")).join(":");
    }
  }

  // 4. orbital_compare (alias: scale_orbit) — rotating orbital overlay + sweeping shimmer
  function drawOrbitalCompareOverlay(canvas, localT, W, H, S, accentRgb, pct) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const [ar, ag, ab] = accentRgb;
    ctx.clearRect(0, 0, W, H);
    const cx = W * 0.5, cy = H * 0.52 + 27.7 * S;

    for (let k = 0; k < 3; k++) {
      const rp = (localT * 0.25 + k / 3) % 1;
      ctx.strokeStyle = `rgba(${ar},${ag},${ab},${(1 - rp) * 0.16})`; ctx.lineWidth = 1.2 * S;
      ctx.beginPath(); ctx.arc(cx, cy, (140 + rp * 210) * S, 0, Math.PI * 2); ctx.stroke();
    }

    const splitX = cx - 231 * S + (462 * S) * (pct / 100);
    ctx.save();
    ctx.beginPath(); ctx.rect(cx - 231 * S, cy - 231 * S, Math.max(0, splitX - (cx - 231 * S)), 462 * S); ctx.clip();
    const rOrb = 186 * S, rotA = localT * 0.65;
    ctx.strokeStyle = `rgba(${ar},${ag},${ab},0.42)`; ctx.lineWidth = 1.3 * S;
    ctx.beginPath(); ctx.ellipse(cx, cy, rOrb, rOrb * 0.34, -0.32, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, cy, rOrb * 1.12, rOrb * 0.42, 0.28, 0, Math.PI * 2); ctx.stroke();
    const s1x = cx + Math.cos(rotA) * rOrb * Math.cos(-0.32) - Math.sin(rotA) * rOrb * 0.34 * Math.sin(-0.32);
    const s1y = cy + Math.cos(rotA) * rOrb * Math.sin(-0.32) + Math.sin(rotA) * rOrb * 0.34 * Math.cos(-0.32);
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(s1x, s1y, 3.8 * S, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath(); ctx.rect(splitX, cy - 231 * S, Math.max(0, (cx + 231 * S) - splitX), 462 * S); ctx.clip();
    const rayX = cx + 80 * S + Math.sin(localT * 1.2) * 35 * S;
    const rg = ctx.createLinearGradient(rayX - 50 * S, cy - 230 * S, rayX + 50 * S, cy + 230 * S);
    rg.addColorStop(0, "rgba(180,225,255,0)"); rg.addColorStop(0.5, "rgba(220,238,255,0.12)"); rg.addColorStop(1, "rgba(180,225,255,0)");
    ctx.fillStyle = rg; ctx.fillRect(cx - 231 * S, cy - 231 * S, 462 * S, 462 * S);
    ctx.restore();
  }

  // 5. dust_quote (alias: mote_finale) — rotating diagonal light beam + 160 physics motes
  function drawDustQuote(canvas, sc, localT, W, H, S, accentRgb) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const [ar, ag, ab] = accentRgb;
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.85);
    bg.addColorStop(0, "#0d1626"); bg.addColorStop(0.55, "#050911"); bg.addColorStop(1, "#020306");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    const beamAngle = Number(sc.beamAngle ?? 0.24) + Math.sin(localT * 0.35) * 0.035;
    ctx.save(); ctx.translate(W * 0.5, H * 0.48); ctx.rotate(beamAngle);
    const bw = (155 + Math.sin(localT * 0.85) * 20) * S;
    const bgRay = ctx.createLinearGradient(-bw, 0, bw, 0);
    bgRay.addColorStop(0, "rgba(255,220,165,0)"); bgRay.addColorStop(0.32, "rgba(180,220,255,0.06)");
    bgRay.addColorStop(0.5, "rgba(255,235,195,0.16)"); bgRay.addColorStop(0.68, "rgba(180,220,255,0.06)"); bgRay.addColorStop(1, "rgba(255,220,165,0)");
    ctx.fillStyle = bgRay; ctx.fillRect(-bw, -H * 0.9, bw * 2, H * 1.8);
    ctx.restore();

    const rngS = mulberry32(1994);
    for (let i = 0; i < 120; i++) {
      const sx = (rngS() * W + localT * (2 + (i % 3) * 3) * S) % W;
      const sy = ((rngS() * H - localT * (2 + (i % 2) * 2) * S) % H + H) % H;
      ctx.fillStyle = `rgba(255,255,255,${(0.16 + rngS() * 0.42 * (0.65 + 0.35 * Math.sin(localT * 2.2 + i))).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(sx, sy, (0.45 + rngS() * 1.0) * S, 0, Math.PI * 2); ctx.fill();
    }

    const rngM = mulberry32(6060);
    for (let i = 0; i < 160; i++) {
      const bx = rngM() * W, by = rngM() * H;
      const vx = (rngM() - 0.5) * 24 * S, vy = -(10 + rngM() * 22) * S;
      const px = ((bx + vx * localT + Math.sin(localT * (0.8 + rngM()) + i) * 18 * S) % W + W) % W;
      const py = ((by + vy * localT) % H + H) % H;
      const perp = Math.abs((px - W * 0.5) * Math.cos(beamAngle) + (py - H * 0.48) * Math.sin(beamAngle));
      const inBeam = clamp(1 - perp / (135 * S), 0, 1);
      const al = 0.08 + inBeam * 0.72 * (0.7 + 0.3 * Math.sin(localT * 3.4 + i));
      ctx.fillStyle = inBeam > 0.35 ? `rgba(255,240,200,${al.toFixed(2)})` : `rgba(${ar},${ag},${ab},${(al * 0.8).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(px, py, (0.9 + rngM() * 2.1 + inBeam * 1.2) * S, 0, Math.PI * 2); ctx.fill();
    }

    if (sc.showDot !== false) {
      const ex = W * 0.5, ey = H * 0.30 + Math.sin(localT * 1.1) * 5 * S;
      for (let k = 0; k < 2; k++) {
        const rp = (localT * 0.45 + k * 0.5) % 1;
        ctx.strokeStyle = `rgba(${ar},${ag},${ab},${(1 - rp) * 0.42})`; ctx.lineWidth = 1.4 * S;
        ctx.beginPath(); ctx.arc(ex, ey, (6 + rp * 48) * S, 0, Math.PI * 2); ctx.stroke();
      }
      const eg = ctx.createRadialGradient(ex, ey, 0, ex, ey, 22 * S);
      eg.addColorStop(0, "rgba(220,242,255,1)"); eg.addColorStop(0.25, `rgba(${ar},${ag},${ab},0.75)`); eg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, ey, 22 * S, 0, Math.PI * 2); ctx.fill();
    }
  }

  // 6. focus_loupe (alias: reticle) — mathematical cover-crop zoom + rays + loupe + waveform scope
  function updateFocusLoupe(el, sc, localT, dur, W, H, S, accentRgb) {
    const imgEl = el.querySelector(".reticle-img");
    const fx = Number(sc.focusX ?? 0.5);
    const fy = Number(sc.focusY ?? 0.5);
    const aspect = Number(sc.imgAspect || (imgEl?.naturalWidth && imgEl?.naturalHeight ? imgEl.naturalWidth / imgEl.naturalHeight : 1.0));
    const zoomP = easeInOutCubic(clamp((localT - 0.1) / Math.max(1.2, dur * 0.65)));
    const zoom = lerp(Number(sc.zoomFrom ?? 1.02), Number(sc.zoomTo ?? 2.35), zoomP) + (localT / dur) * 0.18;
    const destX = W * 0.5 + Math.sin(localT * 0.7) * 8 * S;
    const destY = lerp(H * 0.52, H * 0.49, zoomP) + Math.cos(localT * 0.55) * 6 * S;
    const lay = computeReticleLayout(W, H, aspect, fx, fy, zoom, destX, destY);

    if (imgEl) {
      imgEl.style.width = `${lay.cw}px`; imgEl.style.height = `${lay.ch}px`;
      imgEl.style.transform = `translate(${lay.tx}px, ${lay.ty}px)`;
    }

    const rcv = el.querySelector(".reticle-rays");
    if (rcv && sc.showRays !== false) {
      const rcx = rcv.getContext("2d");
      rcx.clearRect(0, 0, W, H);
      for (let r = 0; r < 3; r++) {
        const rx = W * (0.28 + r * 0.24) + Math.sin(localT * (0.45 + r * 0.18) + r) * 32 * S;
        const rw = (58 + r * 20) * S;
        const rg = rcx.createLinearGradient(rx - rw, 0, rx + rw, H * 0.2);
        rg.addColorStop(0, "rgba(255,235,200,0)"); rg.addColorStop(0.5, `rgba(210,232,255,${(0.055 + 0.03 * Math.sin(localT * 1.4 + r)).toFixed(3)})`); rg.addColorStop(1, "rgba(255,235,200,0)");
        rcx.fillStyle = rg;
        rcx.beginPath(); rcx.moveTo(rx - rw * 0.6, 0); rcx.lineTo(rx + rw * 0.6, 0);
        rcx.lineTo(rx + rw * 1.2 - 140 * S, H); rcx.lineTo(rx - rw * 0.4 - 140 * S, H); rcx.closePath(); rcx.fill();
      }
      const srng = mulberry32(3131);
      for (let k = 0; k < 42; k++) {
        const sx = ((srng() * W + Math.sin(localT * 0.8 + k) * 14 * S) % W + W) % W;
        const sy = ((srng() * H - localT * (10 + (k % 3) * 9) * S) % H + H) % H;
        rcx.fillStyle = `rgba(220,240,255,${(0.18 + 0.28 * Math.sin(localT * 3 + k)).toFixed(2)})`;
        rcx.beginPath(); rcx.arc(sx, sy, (0.7 + srng() * 1.4) * S, 0, Math.PI * 2); rcx.fill();
      }
    }

    const scv = el.querySelector(".reticle-scope");
    if (scv && sc.showScope !== false) {
      const sctx = scv.getContext("2d");
      const sw = scv.width, sh = scv.height;
      sctx.clearRect(0, 0, sw, sh);
      sctx.strokeStyle = "rgba(255,255,255,0.12)"; sctx.lineWidth = 1;
      sctx.beginPath(); sctx.moveTo(0, sh * 0.72); sctx.lineTo(sw, sh * 0.72); sctx.stroke();
      const peakU = (localT * 0.36) % 1.0;
      sctx.strokeStyle = `rgb(${accentRgb.join(",")})`; sctx.lineWidth = 1.8 * S;
      sctx.beginPath();
      for (let x = 0; x <= sw; x += 2) {
        const u = x / sw;
        const y = sh * 0.76 - Math.exp(-Math.pow((u - peakU) * 15, 2)) * sh * 0.56 + Math.sin(u * 48 - localT * 12) * 3 * S;
        if (x === 0) sctx.moveTo(x, y); else sctx.lineTo(x, y);
      }
      sctx.stroke();
      sctx.fillStyle = "rgba(255,255,255,0.58)"; sctx.font = `700 ${7.5 * S}px 'JetBrains Mono', monospace`;
      sctx.fillText(sc.scopeLabel || "OPTICAL SIGNAL SCAN", 8 * S, 13 * S);
    }

    const lockT = clamp((localT - 0.55) / 0.55), lockE = easeOutBack(lockT);
    const ring = el.querySelector(".rt-ring-outer"), cross = el.querySelector(".rt-cross");
    const pulse = el.querySelector(".rt-pulse"), lead = el.querySelector(".rt-lead"), leadDot = el.querySelector(".rt-lead-dot");
    const card = el.querySelector(".reticle-card"), loupe = el.querySelector(".reticle-loupe"), loupeImg = el.querySelector(".reticle-loupe-img");

    if (ring) { ring.setAttribute("transform", `translate(${lay.dotX.toFixed(1)}, ${lay.dotY.toFixed(1)}) rotate(${(localT * 18).toFixed(1)}) scale(${lerp(2.1, 1.0, lockE).toFixed(3)})`); ring.setAttribute("opacity", String(clamp(lockT * 1.4))); }
    if (cross) { cross.setAttribute("transform", `translate(${lay.dotX.toFixed(1)}, ${lay.dotY.toFixed(1)}) scale(${lerp(1.6, 1.0, lockE).toFixed(3)})`); cross.setAttribute("opacity", String(clamp(lockT * 1.4))); }
    if (pulse && localT > 0.9) {
      const pp = ((localT - 0.9) * 0.85) % 1;
      pulse.setAttribute("cx", lay.dotX.toFixed(1)); pulse.setAttribute("cy", lay.dotY.toFixed(1));
      pulse.setAttribute("r", String((10 + pp * 46) * S)); pulse.setAttribute("opacity", String((1 - pp) * 0.72));
    }

    const lpShow = easeOutBack(clamp((localT - 1.15) / 0.45));
    if (loupe && loupeImg) {
      const lr = 58 * S;
      const lx = clamp(lay.dotX - 165 * S, 28 * S, W - lr * 2 - 28 * S);
      const ly = clamp(lay.dotY - 170 * S, 185 * S, H * 0.44);
      loupe.style.left = `${lx}px`; loupe.style.top = `${ly}px`;
      loupe.style.transform = `scale(${lerp(0.55, 1, lpShow)})`; loupe.style.opacity = String(clamp((localT - 1.15) / 0.25));
      const mag = Number(sc.loupeMag ?? 7.5);
      const lcw = lay.cw * (mag / zoom), lch = lay.ch * (mag / zoom);
      loupeImg.style.width = `${lcw}px`; loupeImg.style.height = `${lch}px`;
      loupeImg.style.transform = `translate(${lr - fx * lcw}px, ${lr - fy * lch}px)`;
      if (lead && leadDot) {
        lead.setAttribute("x1", lay.dotX.toFixed(1)); lead.setAttribute("y1", lay.dotY.toFixed(1));
        lead.setAttribute("x2", (lx + lr).toFixed(1)); lead.setAttribute("y2", (ly + lr * 2).toFixed(1));
        lead.setAttribute("opacity", String(clamp((localT - 1.25) / 0.3) * 0.78));
        leadDot.setAttribute("cx", lay.dotX.toFixed(1)); leadDot.setAttribute("cy", lay.dotY.toFixed(1));
        leadDot.setAttribute("opacity", String(clamp((localT - 1.1) / 0.25)));
      }
    }
    if (card) {
      const cp = easeOutCubic(clamp((localT - 1.32) / 0.45));
      card.style.right = `${32 * S}px`; card.style.top = `${clamp(lay.dotY + 72 * S, H * 0.56, H * 0.67)}px`;
      card.style.transform = `translateY(${(1 - cp) * 16 * S}px)`; card.style.opacity = String(cp);
    }
  }

  window.CinemaMotion = { drawRadialSystem, drawCraftFlyby, drawSignalTimeline, drawOrbitalCompareOverlay, drawDustQuote, updateFocusLoupe };
})();
