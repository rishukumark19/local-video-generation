/* True-Crime Museum Heist Thriller — Continuous Word-Locked Blueprint & Evidence Scenes */
(function () {
  const { clamp, lerp, easeOutExpo, easeOutCubic, easeOutQuart, easeOutBack, easeInOutCubic, esc, mulberry32, computeReticleLayout, parseTimelineItem } = window.CinemaUtils;
  const cueAt = (sc, k, fb) => (sc.cues && typeof sc.cues[k] === "number" ? sc.cues[k] : fb);

  function buildHpWords(text) {
    let idx = 0;
    return String(text || "").split("\n").map((line) =>
      line.split(/\s+/).filter(Boolean).map((w) => `<span class="hp-wmask"><span class="hp-win" data-hwi="${idx++}">${esc(w)}</span></span>`).join("")
    ).join("<br/>");
  }

  function drawEmeraldSlate(ctx, W, H, localT, S, seed) {
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.85);
    bg.addColorStop(0, "#12211b"); bg.addColorStop(0.55, "#08100d"); bg.addColorStop(1, "#040706");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const gs = 42 * S, oy = (localT * 12 * S) % gs;
    ctx.strokeStyle = "rgba(212, 174, 106, 0.045)"; ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += gs) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = oy - gs; y <= H + gs; y += gs) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    const rng = mulberry32(seed);
    for (let i = 0; i < 65; i++) {
      const px = ((rng() * W + Math.sin(localT * 0.55 + i) * 14 * S) % W + W) % W;
      const py = ((rng() * H - localT * (8 + rng() * 14) * S) % H + H) % H;
      ctx.fillStyle = `rgba(240, 224, 184, ${(0.08 + 0.16 * Math.sin(localT * 2.5 + i)).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(px, py, (0.7 + rng() * 1.4) * S, 0, Math.PI * 2); ctx.fill();
    }
  }

  function buildHeistScene(sc, shot, i, ctx) {
    const { W, H, S } = ctx;
    const img = sc.imageDataUrl || sc.imageUrl || "";
    const extra0 = (sc.extraImages || [])[0] || "";

    if (shot === "heist_open") {
      return `
        <img class="hp-photo" src="${img}" alt="" />
        <canvas class="hp-canvas hp-spot" width="${W}" height="${H}" style="z-index:8;pointer-events:none"></canvas>
        <div class="hp-top-scrim"></div><div class="hp-bot-scrim"></div>
        <div class="hp-hud-top"><span>LOUVRE · <strong>SALON CARRÉ</strong></span><span class="hp-clock">07:15 AM · <strong class="is-red hp-st">STOLEN</strong></span></div>
        <div class="hp-stamp-miss">CASE OPEN · 1911</div>
        <div class="hp-head is-bottom">
          ${sc.kicker ? `<div class="hp-kicker">${esc(sc.kicker)}</div>` : ""}
          <h1 class="hp-title" style="font-size:${49 * S}px">${buildHpWords(sc.headline)}</h1>
          ${sc.subtext ? `<p class="hp-sub">${esc(sc.subtext)}</p>` : ""}
        </div>`;
    }

    if (shot === "heist_blueprint") {
      return `
        <canvas class="hp-canvas hp-cv" width="${W}" height="${H}"></canvas>
        <div class="hp-top-scrim"></div><div class="hp-bot-scrim"></div>
        <div class="hp-head">
          ${sc.kicker ? `<div class="hp-kicker">${esc(sc.kicker)}</div>` : ""}
          <h1 class="hp-title" style="font-size:${43 * S}px">${buildHpWords(sc.headline)}</h1>
          ${sc.subtext ? `<p class="hp-sub">${esc(sc.subtext)}</p>` : ""}
        </div>
        <div class="hp-hud-bot">
          <div><div class="hp-m-lbl">ESCAPE TIME</div><div class="hp-m-val is-brass hb-tm">00:00</div></div>
          <div><div class="hp-m-lbl">DISTANCE</div><div class="hp-m-val hb-dst">0 m</div></div>
          <div style="text-align:right"><div class="hp-m-lbl">ALARMS</div><div class="hp-m-val is-red">0</div></div>
        </div>`;
    }

    if (shot === "heist_suspect") {
      return `
        <div class="reticle-stage" style="background:#080c0a"><img class="reticle-img" src="${img}" alt="" style="filter:grayscale(1) sepia(0.24) contrast(1.12) brightness(0.88)" /><canvas class="hp-canvas hp-spot" width="${W}" height="${H}" style="z-index:6;pointer-events:none"></canvas></div>
        <div class="hp-top-scrim"></div><div class="hp-bot-scrim"></div>
        <div class="hp-head">
          ${sc.kicker ? `<div class="hp-kicker">${esc(sc.kicker)}</div>` : ""}
          <h1 class="hp-title" style="font-size:${43 * S}px">${buildHpWords(sc.headline)}</h1>
          ${sc.subtext ? `<p class="hp-sub">${esc(sc.subtext)}</p>` : ""}
        </div>
        <svg class="reticle-svg" viewBox="0 0 ${W} ${H}">
          <g class="hs-ring" opacity="0"><circle r="${48 * S}" fill="none" stroke="#d64538" stroke-width="${1.4 * S}" stroke-dasharray="${12 * S} ${7 * S}"/><circle r="${34 * S}" fill="none" stroke="rgba(212,174,106,0.55)" stroke-width="${0.9 * S}"/></g>
          <line class="hs-lead" stroke="rgba(212,174,106,0.8)" stroke-width="${1.2 * S}" opacity="0"/>
        </svg>
        <div class="hp-mug-loupe" style="opacity:0"><img class="pro-loupe-img" src="${img}" alt="" style="filter:sepia(0.2) contrast(1.18)" /></div>
        <div class="hp-dossier" style="opacity:0">
          <div style="font-family:'JetBrains Mono',monospace;font-size:${9.5 * S}px;letter-spacing:0.16em;color:#e05344">${esc(sc.reticleTag || "PARIS POLICE · #378.699")}</div>
          <div style="font-family:'DM Serif Display',Georgia,serif;font-size:${21 * S}px;color:#f4efe4;margin-top:2px">${esc(sc.reticleLabel || "Vincenzo Peruggia")}</div>
          <div style="font-family:'Space Grotesk',sans-serif;font-size:${11.5 * S}px;color:rgba(226,220,204,0.78);margin-top:2px">${esc(sc.reticleSub || "Former Louvre glass worker")}</div>
        </div>
        <canvas class="pro-scope" width="${186 * S}" height="${54 * S}"></canvas>`;
    }

    if (shot === "heist_timeline") {
      const items = (sc.items || []).slice(0, 4).map((raw, k) => parseTimelineItem(raw, k));
      return `
        <canvas class="hp-canvas hp-cv" width="${W}" height="${H}"></canvas>
        <div class="hp-top-scrim"></div><div class="hp-bot-scrim"></div>
        <div class="hp-head">
          ${sc.kicker ? `<div class="hp-kicker">${esc(sc.kicker)}</div>` : ""}
          <h1 class="hp-title" style="font-size:${42 * S}px">${buildHpWords(sc.headline)}</h1>
        </div>
        <div class="hp-tl-list">
          ${items.map((it, k) => `<div class="hp-tl-row" data-si="${k}">
            ${k === 3 && img ? `<img class="hp-tl-bgpic" src="${img}" alt="" />` : ""}
            <div class="pro-sig-yr">${esc(it.year)}</div>
            <div class="pro-sig-txt">${esc(it.desc)}</div>
          </div>`).join("")}
        </div>
        <div class="pro-sig-foot"><span>${esc(sc.timerLabel || "DAYS MISSING")}</span><span class="pro-sig-timer hp-days">0 DAYS</span></div>`;
    }

    if (shot === "heist_compare") {
      return `
        <canvas class="hp-canvas hp-cv" width="${W}" height="${H}"></canvas>
        <div class="hp-top-scrim"></div><div class="hp-bot-scrim"></div>
        <div class="hp-head">
          ${sc.kicker ? `<div class="hp-kicker">${esc(sc.kicker)}</div>` : ""}
          <h1 class="hp-title" style="font-size:${43 * S}px">${buildHpWords(sc.headline)}</h1>
          ${sc.subtext ? `<p class="hp-sub">${esc(sc.subtext)}</p>` : ""}
        </div>
        <div class="hp-cmp-frame">
          <img class="hp-cmp-img" src="${extra0 || img}" alt="" style="filter:contrast(1.12) sepia(0.18)" />
          <div class="hp-cmp-top"><img class="hp-cmp-img hc-mona" src="${img}" alt="" /></div>
          <div class="hp-cmp-bar"><div class="hp-cmp-diamond"></div></div>
          <div class="hp-cmp-tag" style="left:${12 * S}px">${esc(sc.labels?.[0] || "Before · 1911")}</div>
          <div class="hp-cmp-tag" style="right:${12 * S}px">${esc(sc.labels?.[1] || "28 hrs later")}</div>
        </div>`;
    }

    // heist_finale
    return `
      ${img ? `<img class="hp-news-bg" src="${img}" alt="" />` : ""}
      <canvas class="hp-canvas hp-spot" width="${W}" height="${H}" style="z-index:4;pointer-events:none"></canvas>
      <div class="hp-head is-center">
        ${sc.kicker ? `<div class="hp-kicker" style="align-self:center;margin-bottom:${10 * S}px">${esc(sc.kicker)}</div>` : ""}
        <h1 class="hp-title" style="font-size:${43 * S}px;line-height:1.18;max-width:88%">${buildHpWords(sc.headline)}</h1>
        <div class="hf-rule" style="width:${106 * S}px;height:1.5px;background:linear-gradient(90deg,transparent,#d4ae6a,transparent);margin:${20 * S}px 0"></div>
        ${sc.subtext ? `<div style="font-family:'DM Serif Display',Georgia,serif;font-style:italic;font-size:${17 * S}px;color:rgba(212,174,106,0.90)">${esc(sc.subtext)}</div>` : ""}
      </div>`;
  }

  function updateHeistScene(el, sc, shot, localT, dur, W, H, S) {
    el.querySelectorAll(".hp-win").forEach((w) => {
      const wp = clamp((localT - 0.08 - Number(w.dataset.hwi) * 0.068) / 0.45);
      w.style.transform = `translateY(${(1 - easeOutQuart(wp)) * 108}%)`;
      w.style.opacity = String(clamp(wp * 2.5));
    });

    if (shot === "heist_open") {
      const p = easeInOutCubic(clamp(localT / dur));
      const ph = el.querySelector(".hp-photo");
      if (ph) ph.style.transform = `scale(${lerp(1.03, 1.15, p)}) translate(${lerp(-10 * S, 10 * S, p)}px, ${lerp(0, -14 * S, p)}px)`;
      const cv = el.querySelector(".hp-spot"), ctx = cv.getContext("2d");
      ctx.clearRect(0, 0, W, H);
      // Sweeping gallery flashlight cone
      const bx = W * 0.48 + Math.sin(localT * 0.95) * 140 * S, by = H * 0.34 + Math.cos(localT * 0.65) * 55 * S;
      const g = ctx.createRadialGradient(bx, by, 10 * S, bx, by, 210 * S);
      g.addColorStop(0, "rgba(255,232,178,0.22)"); g.addColorStop(0.55, "rgba(212,174,106,0.06)"); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      const rng = mulberry32(1911);
      for (let i = 0; i < 48; i++) {
        const px = ((rng() * W + Math.sin(localT * 0.7 + i) * 16 * S) % W + W) % W;
        const py = ((rng() * H - localT * (10 + rng() * 14) * S) % H + H) % H;
        ctx.fillStyle = `rgba(248,228,186,${(0.12 + 0.24 * Math.sin(localT * 3 + i)).toFixed(2)})`;
        ctx.beginPath(); ctx.arc(px, py, (0.8 + rng() * 1.4) * S, 0, Math.PI * 2); ctx.fill();
      }
      const st = el.querySelector(".hp-stamp-miss");
      const mt = cueAt(sc, "smock", 3.4);
      if (st) { const sp = easeOutBack(clamp((localT - mt + 1.0) / 0.35)); st.style.transform = `rotate(-9deg) scale(${lerp(1.75, 1, sp)})`; st.style.opacity = String(clamp((localT - mt + 1.0) / 0.16)); }
    }

    if (shot === "heist_blueprint") {
      const cv = el.querySelector(".hp-cv"), ctx = cv.getContext("2d");
      drawEmeraldSlate(ctx, W, H, localT, S, 1911);
      const p = clamp(localT / Math.max(1, dur - 0.1));
      // Architectural Louvre floorplan rooms
      const rooms = [
        { x: 52,  y: 295, w: 175, h: 175, lbl: "SALON CARRÉ" },
        { x: 242, y: 295, w: 245, h: 120, lbl: "GRANDE GALERIE" },
        { x: 52,  y: 486, w: 128, h: 135, lbl: "STAIRWELL" },
        { x: 196, y: 432, w: 291, h: 190, lbl: "COURTYARD" },
      ];
      rooms.forEach((rm, k) => {
        ctx.strokeStyle = k === 0 ? "rgba(214,69,56,0.72)" : "rgba(212,174,106,0.42)";
        ctx.lineWidth = (k === 0 ? 2.2 : 1.4) * S;
        ctx.fillStyle = k === 0 ? "rgba(214,69,56,0.06)" : "rgba(212,174,106,0.03)";
        ctx.fillRect(rm.x * S, rm.y * S, rm.w * S, rm.h * S);
        ctx.strokeRect(rm.x * S, rm.y * S, rm.w * S, rm.h * S);
        ctx.font = `700 ${9.2 * S}px 'JetBrains Mono', monospace`;
        ctx.fillStyle = "rgba(212,174,106,0.68)";
        ctx.fillText(rm.lbl, (rm.x + 12) * S, (rm.y + 22) * S);
      });
      // Mona Lisa red target box inside Salon Carré
      ctx.fillStyle = "#d64538";
      ctx.fillRect(88 * S, 355 * S, 18 * S, 24 * S);
      ctx.strokeStyle = "#f4efe4"; ctx.lineWidth = 1.2 * S; ctx.strokeRect(88 * S, 355 * S, 18 * S, 24 * S);

      // Rotating guard patrol lantern cones
      [ { x: 380 * S, y: 360 * S, ph: 0.4, spd: 1.05, r: 95 * S }, { x: 330 * S, y: 540 * S, ph: 2.3, spd: -0.9, r: 105 * S } ].forEach((gd) => {
        const a = gd.ph + Math.sin(localT * gd.spd) * 1.1;
        ctx.fillStyle = "rgba(214,69,56,0.14)";
        ctx.beginPath(); ctx.moveTo(gd.x, gd.y); ctx.arc(gd.x, gd.y, gd.r, a - 0.35, a + 0.35); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#e05344"; ctx.beginPath(); ctx.arc(gd.x, gd.y, 4 * S, 0, Math.PI * 2); ctx.fill();
      });

      // Live dashed brass escape path racing smoothly out to Rue de Rivoli!
      const pts = [[97, 367], [156, 367], [156, 468], [116, 468], [116, 560], [260, 560], [260, 678], [462, 678]];
      const segs = []; let totLen = 0;
      for (let k = 0; k < pts.length - 1; k++) { const d = Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]); segs.push(d); totLen += d; }
      const escP = easeInOutCubic(clamp(p / 0.80));
      const drawLen = escP * totLen;
      ctx.strokeStyle = "#d4ae6a"; ctx.lineWidth = 3 * S; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(pts[0][0] * S, pts[0][1] * S);
      let rem = drawLen, hx = pts[0][0], hy = pts[0][1];
      for (let k = 0; k < segs.length && rem > 0; k++) {
        if (rem >= segs[k]) { hx = pts[k + 1][0]; hy = pts[k + 1][1]; ctx.lineTo(hx * S, hy * S); rem -= segs[k]; }
        else { const f = rem / segs[k]; hx = lerp(pts[k][0], pts[k + 1][0], f); hy = lerp(pts[k][1], pts[k + 1][1], f); ctx.lineTo(hx * S, hy * S); rem = 0; }
      }
      ctx.stroke();
      const rp = (localT * 1.4) % 1;
      ctx.strokeStyle = `rgba(212,174,106,${(1 - rp) * 0.85})`; ctx.lineWidth = 1.6 * S;
      ctx.beginPath(); ctx.arc(hx * S, hy * S, (7 + rp * 22) * S, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#f4efe4"; ctx.beginPath(); ctx.arc(hx * S, hy * S, 4.5 * S, 0, Math.PI * 2); ctx.fill();
      ctx.font = `700 ${9.5 * S}px 'JetBrains Mono', monospace`; ctx.fillStyle = "#f4efe4";
      ctx.fillText("EXIT → RUE DE RIVOLI", 295 * S, 704 * S);

      const tm = el.querySelector(".hb-tm"), ds = el.querySelector(".hb-dst");
      if (tm) { const sec = Math.floor(lerp(0, 252, escP)); tm.textContent = `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`; }
      if (ds) ds.textContent = `${Math.round(lerp(0, 180, escP))} m`;
    }

    if (shot === "heist_suspect") {
      const imgEl = el.querySelector(".reticle-img");
      const fx = Number(sc.focusX ?? 0.34), fy = Number(sc.focusY ?? 0.78);
      const zp = easeInOutCubic(clamp(localT / Math.max(2.0, dur * 0.85)));
      // Keep Peruggia's full portrait clearly visible (never crop his forehead!)
      const zoom = lerp(1.0, 1.07, zp);
      const lay = computeReticleLayout(W, H, Number(sc.imgAspect || 798 / 875), fx, fy, zoom, W * 0.50, H * 0.68);
      if (imgEl) {
        imgEl.style.width = `${lay.cw}px`; imgEl.style.height = `${lay.ch}px`;
        // Center vertically so full head + handwritten 378.699 stay cleanly in frame!
        const cx = clamp((W - lay.cw) * 0.5 + Math.sin(localT * 0.55) * 8 * S, W - lay.cw, 0);
        const cy = clamp((H - lay.ch) * 0.52, H - lay.ch, 0);
        imgEl.style.transform = `translate(${cx}px, ${cy}px)`;
        lay.dotX = cx + fx * lay.cw;
        lay.dotY = cy + fy * lay.ch;
      }
      const sp = el.querySelector(".hp-spot").getContext("2d"); sp.clearRect(0, 0, W, H);
      const gx = W * 0.5 + Math.sin(localT * 0.7) * 80 * S;
      const g = sp.createRadialGradient(gx, H * 0.42, 0, gx, H * 0.42, 260 * S);
      g.addColorStop(0, "rgba(212,174,106,0.16)"); g.addColorStop(1, "rgba(0,0,0,0)");
      sp.fillStyle = g; sp.fillRect(0, 0, W, H);

      const eT = cueAt(sc, "suspect", 1.2), lT = cueAt(sc, "case", 2.6);
      const ring = el.querySelector(".hs-ring"), lead = el.querySelector(".hs-lead");
      const lk = easeOutBack(clamp((localT - eT) / 0.52));
      if (ring) { ring.setAttribute("transform", `translate(${lay.dotX.toFixed(1)},${lay.dotY.toFixed(1)}) rotate(${(localT * 18).toFixed(1)}) scale(${lerp(1.9, 1, lk).toFixed(3)})`); ring.setAttribute("opacity", String(clamp((localT - eT) / 0.3))); }
      const lp = el.querySelector(".hp-mug-loupe"), li = el.querySelector(".pro-loupe-img");
      const ls = easeOutBack(clamp((localT - lT) / 0.48));
      if (lp && li) {
        // Place brass loupe cleanly top-left of dossier — ZERO overlap!
        const lr = 62 * S, lx = 26 * S, ly = H * 0.53;
        lp.style.left = `${lx}px`; lp.style.top = `${ly}px`; lp.style.transform = `scale(${lerp(0.6, 1, ls)})`; lp.style.opacity = String(clamp((localT - lT) / 0.25));
        const mag = 2.0, lcw = lay.cw * (mag / zoom), lch = lay.ch * (mag / zoom);
        li.style.width = `${lcw}px`; li.style.height = `${lch}px`; li.style.transform = `translate(${lr - fx * lcw}px,${lr - fy * lch}px)`;
        if (lead) { lead.setAttribute("x1", lay.dotX.toFixed(1)); lead.setAttribute("y1", lay.dotY.toFixed(1)); lead.setAttribute("x2", (lx + lr).toFixed(1)); lead.setAttribute("y2", (ly + lr * 2).toFixed(1)); lead.setAttribute("opacity", String(clamp((localT - lT) / 0.3) * 0.8)); }
      }
      const dos = el.querySelector(".hp-dossier");
      if (dos) { const dp = easeOutQuart(clamp((localT - eT - 0.15) / 0.48)); dos.style.right = `${26 * S}px`; dos.style.top = `${H * 0.57}px`; dos.style.maxWidth = `${225 * S}px`; dos.style.transform = `translateY(${(1 - dp) * 14 * S}px)`; dos.style.opacity = String(dp); }
      const scv = el.querySelector(".pro-scope");
      if (scv) {
        const sx = scv.getContext("2d"), sw = scv.width, sh = scv.height; sx.clearRect(0, 0, sw, sh);
        sx.strokeStyle = "#d64538"; sx.lineWidth = 1.6 * S; sx.beginPath();
        for (let x = 0; x <= sw; x += 2) { const u = x / sw; const y = sh * 0.55 + Math.sin(u * 28 - localT * 11) * 14 * S * Math.sin(u * Math.PI); if (x === 0) sx.moveTo(x, y); else sx.lineTo(x, y); }
        sx.stroke();
        sx.fillStyle = "rgba(226,220,204,0.68)"; sx.font = `700 ${7 * S}px 'JetBrains Mono', monospace`; sx.fillText("ARCHIVE DOSSIER · 1913", 2 * S, 11 * S);
      }
    }

    if (shot === "heist_timeline") {
      const cv = el.querySelector(".hp-cv"), ctx = cv.getContext("2d");
      drawEmeraldSlate(ctx, W, H, localT, S, 1913);
      const rx = W * 0.14, yTop = H * 0.25, yBot = H * 0.72;
      ctx.strokeStyle = "rgba(214,69,56,0.88)"; ctx.lineWidth = 2.0 * S; ctx.beginPath();
      for (let y = yTop; y <= yBot; y += 3.5 * S) { const u = (y - yTop) / (yBot - yTop); const wx = rx + Math.sin(u * 24 - localT * 7.2) * 10 * S * Math.sin(u * Math.PI); if (y === yTop) ctx.moveTo(wx, y); else ctx.lineTo(wx, y); }
      ctx.stroke();
      for (let k = 0; k < 2; k++) {
        const py = lerp(yTop, yBot, (localT * 0.44 + k * 0.5) % 1);
        const pg = ctx.createRadialGradient(rx, py, 0, rx, py, 26 * S);
        pg.addColorStop(0, "rgba(255,244,218,0.96)"); pg.addColorStop(0.35, "rgba(214,69,56,0.58)"); pg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(rx, py, 26 * S, 0, Math.PI * 2); ctx.fill();
      }
      const wu = (localT * 0.44) % 1;
      el.querySelectorAll(".hp-tl-row").forEach((r) => {
        const k = Number(r.dataset.si), tp = easeOutQuart(clamp((localT - 0.15 - k * 0.34) / 0.46));
        r.style.transform = `translateX(${(1 - tp) * 26 * S}px)`; r.style.opacity = String(tp);
        const active = Math.abs(wu - k / 3) < 0.22; r.classList.toggle("is-active", active);
        const my = lerp(yTop + 26 * S, yBot - 26 * S, k / 3), rp = (localT * 0.72 + k * 0.27) % 1;
        ctx.strokeStyle = `rgba(212,174,106,${(1 - rp) * (active ? 0.9 : 0.38)})`; ctx.lineWidth = 1.4 * S;
        ctx.beginPath(); ctx.arc(rx, my, (7 + rp * 22) * S, 0, Math.PI * 2); ctx.stroke();
      });
      const dy = el.querySelector(".hp-days");
      if (dy) dy.textContent = `${Math.round(lerp(0, 842, clamp(localT / dur)))} DAYS`;
    }

    if (shot === "heist_compare") {
      const cv = el.querySelector(".hp-cv"), ctx = cv.getContext("2d");
      drawEmeraldSlate(ctx, W, H, localT, S, 1911);
      // Smooth continuous reveal: starts on Mona Lisa, sweeps cleanly across to the 4 bare hooks by ~4s!
      const pct = clamp(50 + Math.cos(localT * 0.92) * 38, 12, 88);
      const top = el.querySelector(".hp-cmp-top"), bar = el.querySelector(".hp-cmp-bar");
      if (top && bar) { top.style.clipPath = `inset(0 ${100 - pct}% 0 0)`; bar.style.left = `${pct}%`; }
      const mona = el.querySelector(".hc-mona");
      if (mona) mona.style.transform = `scale(${(1.0 + 0.04 * Math.sin(localT * 0.65)).toFixed(3)})`;
    }

    if (shot === "heist_finale") {
      const nb = el.querySelector(".hp-news-bg");
      if (nb) nb.style.transform = `scale(${lerp(1.02, 1.12, easeInOutCubic(localT / dur)).toFixed(3)}) translateY(${lerp(12 * S, -18 * S, localT / dur)}px)`;
      const cv = el.querySelector(".hp-spot"), ctx = cv.getContext("2d");
      ctx.clearRect(0, 0, W, H);
      const ba = -0.2 + Math.sin(localT * 0.4) * 0.04;
      ctx.save(); ctx.translate(W * 0.5, H * 0.46); ctx.rotate(ba);
      const g = ctx.createLinearGradient(-155 * S, 0, 155 * S, 0);
      g.addColorStop(0, "rgba(212,174,106,0)"); g.addColorStop(0.5, "rgba(212,174,106,0.16)"); g.addColorStop(1, "rgba(212,174,106,0)");
      ctx.fillStyle = g; ctx.fillRect(-155 * S, -H, 310 * S, H * 2);
      ctx.restore();
      const rng = mulberry32(1914);
      for (let i = 0; i < 120; i++) {
        const px = ((rng() * W + Math.sin(localT * 0.7 + i) * 16 * S) % W + W) % W;
        const py = ((rng() * H - (10 + rng() * 20) * S * localT) % H + H) % H;
        ctx.fillStyle = `rgba(244,226,184,${(0.10 + 0.34 * Math.sin(localT * 2.8 + i)).toFixed(2)})`;
        ctx.beginPath(); ctx.arc(px, py, (0.8 + rng() * 1.8) * S, 0, Math.PI * 2); ctx.fill();
      }
      const r = el.querySelector(".hf-rule");
      if (r) r.style.transform = `scaleX(${easeOutExpo(clamp((localT - 0.5) / 0.8))})`;
    }
  }

  const HEIST_SHOTS = new Set(["heist_open", "heist_blueprint", "heist_suspect", "heist_timeline", "heist_compare", "heist_finale"]);
  window.CinemaHeist = { HEIST_SHOTS, buildHeistScene, updateHeistScene };
})();
