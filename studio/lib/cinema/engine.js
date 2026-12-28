/* Modular Cinema v5 timeline controller, QA gate & WYSIWYG iframe bridge */
(function () {
  const U = window.CinemaUtils;
  const Fx = window.CinemaFx;
  const M = window.CinemaMotion;
  const Core = window.CinemaCore;
  const { clamp, lerp, easeOutExpo, easeOutCubic, easeOutQuart, easeOutBack, easeInOutCubic, isDarkHex, contrastInk, hexToRgb, fontMeta, canonicalShot, formatWithCommas, $ } = U;

  let STATE = {
    cfg: null, scenes: [], shots: [], timeline: [],
    particles: [], grainTiles: [], capChunks: [],
    accentRgb: [56, 189, 248], fxMode: "grain",
    xf: 0.48, S: 1, W: 540, H: 960,
  };

  window.__init = function (cfg) {
    const W = cfg.width || window.innerWidth || 540;
    const H = cfg.height || window.innerHeight || 960;
    const S = Math.min(W, H) / 540;
    const scenes = cfg.scenes || [];
    const xf = scenes.length > 1 && cfg.look?.cuts !== "straight" ? 0.48 : 0;
    const fxMode = Fx.resolveFxMode(cfg);
    const bg = cfg.look?.color || "#0f172a";
    const accent = cfg.look?.accent || "#38bdf8";
    const dark = isDarkHex(bg);
    const fm = fontMeta(cfg.look?.font);

    const root = document.documentElement.style;
    root.setProperty("--s", String(S));
    root.setProperty("--bg", bg);
    root.setProperty("--accent", accent);
    root.setProperty("--ink", contrastInk(bg));
    root.setProperty("--accent-ink", contrastInk(accent));
    root.setProperty("--card-bg", dark ? "rgba(8, 12, 22, 0.72)" : "rgba(255, 255, 255, 0.92)");
    root.setProperty("--card-border", dark ? "rgba(255, 255, 255, 0.14)" : "rgba(15, 23, 42, 0.12)");
    root.setProperty("--card-ink", dark ? "#f8fafc" : "#0f172a");
    root.setProperty("--track-bg", dark ? "rgba(255, 255, 255, 0.12)" : "rgba(15, 23, 42, 0.10)");
    root.setProperty("--font-display", fm.display);
    root.setProperty("--font-body", fm.body);
    root.setProperty("--ls-display", fm.ls);

    $("hudBadge").hidden = !cfg.showAiTag;
    $("scanlines").style.display = fxMode === "scanlines" ? "block" : "none";
    const isAllEditorial = scenes.length > 0 && scenes.every((s) => window.CinemaEditorial?.EDITORIAL_SHOTS.has(canonicalShot(s.shot)));
    const isAllPro = scenes.length > 0 && scenes.every((s) => window.CinemaPro?.PRO_SHOTS.has(canonicalShot(s.shot)) || window.CinemaHeist?.HEIST_SHOTS.has(canonicalShot(s.shot)));
    $("frameTicks").style.display = (cfg.mode === "animated" || cfg.hideFrameTicks || isAllEditorial || isAllPro) ? "none" : "block";
    if (isAllEditorial || isAllPro) $("progTrack").style.height = `${Math.max(2, 2.2 * S)}px`;
    const gcv = $("grain"); gcv.width = W; gcv.height = H;
    gcv.style.opacity = fxMode === "grain" || fxMode === "stars" ? "0.34" : fxMode === "dust" ? "0.18" : "0";
    $("fx").width = W; $("fx").height = H;

    const timeline = [];
    const shots = [];
    let cursor = 0;
    const scenesRoot = $("scenesRoot");
    scenesRoot.innerHTML = "";
    const imgPool = scenes.map((s) => s.imageDataUrl || s.imageUrl).filter(Boolean);

    scenes.forEach((sc, i) => {
      const dur = Math.max(2, Number(sc.duration) || 4);
      timeline.push({ start: cursor, end: cursor + dur, dur });
      cursor += dur - (i < scenes.length - 1 ? xf : 0);

      const shot = canonicalShot(sc.shot);
      shots.push(shot);
      const el = document.createElement("section");
      el.className = "scene"; el.id = `sc-${i}`; el.style.zIndex = String(10 + i);
      if (window.CinemaHeist?.HEIST_SHOTS.has(shot)) {
        el.innerHTML = window.CinemaHeist.buildHeistScene(sc, shot, i, { W, H, S, bg, accent, mode: cfg.mode || "none", imgPool });
      } else if (window.CinemaPro?.PRO_SHOTS.has(shot)) {
        el.innerHTML = window.CinemaPro.buildProScene(sc, shot, i, { W, H, S, bg, accent, mode: cfg.mode || "none", imgPool });
      } else if (window.CinemaEditorial?.EDITORIAL_SHOTS.has(shot)) {
        el.innerHTML = window.CinemaEditorial.buildEditorialScene(sc, shot, i, { W, H, S, bg, accent, mode: cfg.mode || "none", imgPool });
      } else {
        el.innerHTML = Core.buildSceneMarkup(sc, shot, i, { W, H, S, bg, accent, mode: cfg.mode || "none", imgPool });
      }
      scenesRoot.appendChild(el);
    });

    STATE = {
      cfg, scenes, shots, timeline,
      particles: Fx.buildParticles(fxMode, W, H, S),
      grainTiles: Fx.buildGrainTiles(),
      capChunks: Fx.buildCaptionChunks(scenes, cfg.exactWords || null, cfg.look?.captions || "strip", xf),
      accentRgb: hexToRgb(accent), fxMode, xf, S, W, H,
    };
    return { totalDur: timeline.length ? timeline[timeline.length - 1].end : 1, scenes: scenes.length, xf };
  };

  window.__seek = function (t) {
    const { scenes, shots, timeline, S, W, H, xf, accentRgb, cfg, capChunks } = STATE;
    if (!timeline.length) return;
    const totalDur = timeline[timeline.length - 1].end;
    $("progFill").style.width = `${clamp(t / totalDur) * 100}%`;
    let creditText = "", flashOp = 0;

    scenes.forEach((sc, i) => {
      const win = timeline[i], el = $(`sc-${i}`), shot = shots[i];
      const localT = t - win.start;
      if (t < win.start - 0.01 || t > win.end + 0.06) { el.style.display = "none"; return; }
      el.style.display = "block";
      if (localT >= 0 && localT <= win.dur - xf * 0.4) creditText = sc.credit || "";

      if (i > 0 && localT >= 0 && localT < xf) {
        const p = easeOutExpo(clamp(localT / xf));
        const m = i % 3;
        if (m === 0) { el.style.clipPath = "none"; el.style.opacity = String(easeInOutCubic(clamp(localT / xf))); el.style.transform = `scale(${lerp(1.035, 1, p)})`; }
        else if (m === 1) { el.style.clipPath = `inset(0 ${(1 - p) * 100}% 0 0)`; el.style.opacity = "1"; el.style.transform = `scale(${lerp(1.04, 1, p)})`; }
        else { el.style.clipPath = "none"; el.style.opacity = String(clamp(localT / (xf * 0.85))); el.style.transform = `translateY(${(1 - p) * 26 * S}px) scale(${lerp(1.03, 1, p)})`; }
        flashOp = Math.max(flashOp, Math.sin(clamp(localT / xf) * Math.PI) * 0.14);
      } else {
        el.style.clipPath = "none"; el.style.opacity = "1"; el.style.transform = "scale(1)";
      }

      const bgImg = el.querySelector(".scene-bg");
      if (bgImg && !bgImg.classList.contains("is-backdrop")) {
        const p = easeInOutCubic(clamp(localT / win.dur));
        bgImg.style.transform = `translate(${i % 2 === 0 ? lerp(-8 * S, 8 * S, p) : lerp(10 * S, -8 * S, p)}px, 0) scale(${lerp(sc.zoomFrom ?? (i % 2 === 0 ? 1.0 : 1.11), sc.zoomTo ?? (i % 2 === 0 ? 1.10 : 1.0), p)})`;
      }

      if (window.CinemaHeist?.HEIST_SHOTS.has(shot)) {
        window.CinemaHeist.updateHeistScene(el, sc, shot, localT, win.dur, W, H, S);
        return;
      } else if (window.CinemaPro?.PRO_SHOTS.has(shot)) {
        window.CinemaPro.updateProScene(el, sc, shot, localT, win.dur, W, H, S);
        return;
      }
      if (window.CinemaEditorial?.EDITORIAL_SHOTS.has(shot)) {
        window.CinemaEditorial.updateEditorialScene(el, sc, shot, localT, win.dur, W, H, S);
        return;
      }
      if (shot === "craft_flyby") M.drawCraftFlyby(el.querySelector(".flight-canvas"), sc, localT, win.dur, W, H, S, accentRgb);
      if (shot === "radial_system") M.drawRadialSystem(el.querySelector(".solar-canvas"), sc, localT, win.dur, W, H, S, accentRgb);
      if (shot === "signal_timeline") {
        M.drawSignalTimeline(el.querySelector(".sig-canvas"), sc, localT, win.dur, W, H, S, accentRgb);
        el.querySelectorAll(".sig-card").forEach((card) => {
          const k = Number(card.dataset.ti);
          const tp = easeOutCubic(clamp((localT - 0.18 - k * 0.28) / 0.45));
          const active = Math.abs(((localT * 0.42) % 1) - k / Math.max(1, (sc.items || []).length - 1)) < 0.22;
          card.style.transform = `translateX(${(1 - tp) * 26 * S}px)`; card.style.opacity = String(tp);
          card.style.borderColor = active ? `rgba(${accentRgb.join(",")},0.78)` : "rgba(125,211,252,0.20)";
        });
      }
      if (shot === "dust_quote") {
        M.drawDustQuote(el.querySelector(".mote-canvas"), sc, localT, W, H, S, accentRgb);
        const sheen = el.querySelector(".quote-sheen");
        if (sheen) sheen.style.setProperty("--sheen", `${((localT * 75) % 240) - 120}%`);
      }
      if (shot === "focus_loupe") M.updateFocusLoupe(el, sc, localT, win.dur, W, H, S, accentRgb);

      el.querySelectorAll(".win").forEach((w) => {
        const wp = clamp((localT - 0.08 - Number(w.dataset.wi) * 0.065) / 0.48);
        w.style.transform = `translateY(${(1 - easeOutQuart(wp)) * 108}%)`;
        w.style.opacity = String(clamp(wp * 2.4));
      });
      const eb = el.querySelector(".eyebrow");
      if (eb) { const ep = easeOutCubic(clamp((localT - 0.04) / 0.38)); eb.style.transform = `translateX(${(1 - ep) * -14 * S}px)`; eb.style.opacity = String(ep); }
      const hr = el.querySelector(".head-rule");
      if (hr) hr.style.transform = `scaleX(${easeOutExpo(clamp((localT - 0.26) / 0.5))})`;
      const sub = el.querySelector(".subtext");
      if (sub) { const sp = easeOutCubic(clamp((localT - 0.32) / 0.44)); sub.style.transform = `translateY(${(1 - sp) * 18 * S}px)`; sub.style.opacity = String(sp * 0.92); }
      const qBlock = el.querySelector(".quote-block");
      if (qBlock) {
        const qp = easeOutCubic(clamp((localT - 0.12) / 0.65));
        qBlock.style.transform = `translateY(${(1 - qp) * 20 * S}px)`; qBlock.style.opacity = String(qp);
        const qu = qBlock.querySelector(".quote-underline"); if (qu) qu.style.transform = `scaleX(${easeOutExpo(clamp((localT - 0.42) / 0.55))})`;
      }
      const numEl = el.querySelector(".num-hero");
      if (numEl) {
        const raw = numEl.dataset.raw || "", m = raw.match(/^([^0-9.-]*)([0-9][0-9,]*(?:\.[0-9]+)?)(.*)$/);
        const ne = easeOutExpo(clamp((localT - 0.12) / 1.05));
        if (m) {
          const [, pre, ns, suf] = m, cn = ns.replace(/,/g, ""), dec = (cn.split(".")[1] || "").length, val = parseFloat(cn) * ne;
          numEl.textContent = `${pre}${ns.includes(",") ? formatWithCommas(val, dec) : val.toFixed(dec)}${suf}`;
        }
        numEl.style.transform = `scale(${lerp(0.82, 1, easeOutCubic(clamp((localT - 0.08) / 0.55)))})`;
        const arc = el.querySelector(".num-arc-fg");
        if (arc) { const circ = parseFloat(arc.dataset.circ) || 900; arc.style.strokeDashoffset = String(circ * (1 - 0.78 * easeOutExpo(clamp((localT - 0.14) / 1.15)))); }
      }
      const pol = el.querySelector(".polaroid-wrap");
      if (pol) {
        const pp = easeOutCubic(clamp((localT - 0.14) / 0.58));
        pol.style.transform = `translate(-50%, -44%) translateY(${(1 - pp) * 110 * S}px) scale(${lerp(0.86, 1, pp)}) rotate(${-2.8 + Math.sin(localT * 1.1) * 0.7 + (1 - pp) * 4}deg)`;
        pol.style.opacity = String(clamp((localT - 0.14) / 0.25));
      }
      el.querySelectorAll(".stack-card").forEach((card) => {
        const k = Number(card.dataset.sk), sp = easeOutBack(clamp((localT - 0.16 - k * 0.30) / 0.56));
        card.style.transform = `translateY(${(1 - sp) * 130 * S}px) scale(${lerp(0.76, 1, sp)}) rotate(${Number(card.dataset.rot) + (1 - sp) * (k % 2 ? 9 : -9) + Math.sin(localT * 1.2 + k) * 0.5}deg)`;
        card.style.opacity = String(clamp((localT - 0.16 - k * 0.30) / 0.22));
      });
      const cTop = el.querySelector(".compare-top"), cBar = el.querySelector(".compare-bar");
      if (cTop && cBar) {
        const pct = clamp(50 + Math.sin(localT * 1.15) * 30, 16, 84);
        cTop.style.clipPath = `inset(0 ${100 - pct}% 0 0)`; cBar.style.left = `${pct}%`;
        if (shot === "orbital_compare") {
          M.drawOrbitalCompareOverlay(el.querySelector(".scale-overlay"), localT, W, H, S, accentRgb, pct);
          const imgs = el.querySelectorAll(".compare-img"), spinImg = el.querySelector(".compare-spin");
          if (imgs[0]) imgs[0].style.transform = `scale(${(1.0 + 0.06 * Math.sin(localT * 0.7)).toFixed(3)})`;
          if (spinImg && sc.spinLeft !== false) spinImg.style.transform = `scale(${(0.98 + 0.025 * Math.cos(localT * 0.55)).toFixed(3)}) rotate(${(localT * 2.2).toFixed(2)}deg)`;
        }
      }
      el.querySelectorAll(".chart-row").forEach((row) => {
        const cp = easeOutExpo(clamp((localT - 0.24 - Number(row.dataset.ci) * 0.24) / 0.85));
        row.querySelector(".chart-fill").style.transform = `scaleX(${cp})`;
        row.querySelector(".chart-val").textContent = `${row.dataset.pre || ""}${Math.round((parseFloat(row.dataset.val) || 0) * cp).toLocaleString("en-US")}${row.dataset.suf || ""}`;
      });
      const tlFg = el.querySelector(".tl-rail-fg");
      if (tlFg) tlFg.style.transform = `scaleY(${easeOutCubic(clamp((localT - 0.18) / Math.max(0.9, win.dur * 0.55)))})`;
      el.querySelectorAll(".tl-item").forEach((it) => { const tp = easeOutCubic(clamp((localT - 0.26 - Number(it.dataset.ti) * 0.36) / 0.48)); it.style.transform = `translateX(${(1 - tp) * 24 * S}px)`; it.style.opacity = String(tp); });
      el.querySelectorAll(".step-card").forEach((c) => { const cp = clamp((localT - 0.24 - Number(c.dataset.si) * 0.28) / 0.48), e = easeOutCubic(cp); c.style.transform = `translateX(${(1 - e) * -28 * S}px) translateY(${(1 - e) * 14 * S}px)`; c.style.opacity = String(cp); });
      el.querySelectorAll(".step-conn").forEach((ln) => { const lp = easeOutCubic(clamp((localT - 0.18 - Number(ln.dataset.ci) * 0.28) / 0.24)); ln.style.transform = `scaleY(${lp})`; ln.style.opacity = String(lp); });
      el.querySelectorAll(".co-line").forEach((ln) => { const len = ln.getTotalLength ? ln.getTotalLength() : 160; ln.style.strokeDasharray = String(len); ln.style.strokeDashoffset = String(len * (1 - easeOutCubic(clamp((localT - 0.32 - Number(ln.dataset.li) * 0.34) / 0.36)))); });
      el.querySelectorAll(".co-dot").forEach((dt) => { const dp = easeOutBack(clamp((localT - 0.22 - Number(dt.dataset.di) * 0.34) / 0.32)); dt.style.opacity = String(clamp(dp)); dt.setAttribute("r", String(5.5 * S * clamp(dp, 0, 1.25))); });
      el.querySelectorAll(".callout-pill").forEach((pl) => { const pp = easeOutCubic(clamp((localT - 0.44 - Number(pl.dataset.pi) * 0.34) / 0.38)); pl.style.transform = `translateY(${(1 - pp) * 10 * S}px)`; pl.style.opacity = String(pp); });
      const routeFg = el.querySelector(".route-fg");
      if (routeFg) {
        const len = routeFg.getTotalLength(), mp = easeInOutCubic(clamp((localT - 0.2) / Math.max(1.2, win.dur - 0.8)));
        routeFg.style.strokeDasharray = String(len); routeFg.style.strokeDashoffset = String(len * (1 - mp));
        const pt = routeFg.getPointAtLength(len * mp), comet = el.querySelector(".map-comet");
        if (comet) comet.setAttribute("transform", `translate(${pt.x}, ${pt.y})`);
        const radar = el.querySelector(".map-radar");
        if (radar) { const rp = (localT * 0.9) % 1; radar.setAttribute("r", String((12 + rp * 48) * S)); radar.style.opacity = String((1 - rp) * 0.85); }
      }
      const mStage = el.querySelector(".mascot-stage");
      if (mStage) {
        const ent = easeOutBack(clamp(localT / 0.52)), bob = Math.abs(Math.sin(localT * 5.0)) * -18 * S, sq = 1 + Math.sin(localT * 10.0) * 0.035;
        mStage.style.transform = `translateX(-50%) translateY(${(1 - ent) * 140 * S + bob}px) scale(${1 / sq}, ${sq})`;
        const aL = el.querySelector(".m-arm-l"), aR = el.querySelector(".m-arm-r");
        if (aL) aL.style.transform = `rotate(${Math.sin(localT * 5.6) * 18}deg)`; if (aR) aR.style.transform = `rotate(${-Math.sin(localT * 5.6 + 0.8) * 18}deg)`;
        const eyes = el.querySelector(".m-eyes"); if (eyes) { eyes.style.transform = `scaleY(${(localT % 2.4) < 0.13 ? 0.12 : 1})`; eyes.style.transformOrigin = "130px 112px"; }
        const mouth = el.querySelector(".m-mouth"); if (mouth) { mouth.style.transform = `scaleY(${0.7 + 0.9 * Math.abs(Math.sin(localT * 13))})`; mouth.style.transformOrigin = "center"; }
      }
    });

    $("cutFlash").style.opacity = String(flashOp);
    const cred = $("hudCredit");
    cred.textContent = creditText;
    const actIdx = scenes.findIndex((_, idx) => { const w = timeline[idx]; return t >= w.start && t <= w.end - xf * 0.4; });
    const isPaperAct = actIdx >= 0 && ["paper_table", "print_timeline"].includes(shots[actIdx]);
    cred.style.color = isPaperAct ? "rgba(40,32,22,0.58)" : "rgba(242,234,218,0.62)";
    cred.style.textShadow = isPaperAct ? "none" : "0 1px 4px rgba(0,0,0,0.9)";
    Fx.drawAtmosphere(t, STATE);
    Fx.renderCaptions(t, cfg?.look?.captions || "strip", capChunks);
    $("captionBox").classList.toggle("on-paper", isPaperAct);
  };

  // Automated Pre-Flight QA Check (checks broken imgs, edge clipping, caption overlaps)
  window.__qaCheck = function () {
    const { W, H } = STATE;
    const errors = [], warnings = [];
    const vis = (el) => el && el.offsetParent !== null && parseFloat(getComputedStyle(el).opacity || "1") > 0.15;
    const overlaps = (a, b, pad = 2) => !(a.right - pad < b.left || a.left + pad > b.right || a.bottom - pad < b.top || a.top + pad > b.bottom);

    const activeScene = Array.from(document.querySelectorAll(".scene")).find((s) => s.style.display === "block");
    if (!activeScene) return { ok: false, errors: ["No active scene at timestamp"], warnings };

    activeScene.querySelectorAll("img").forEach((img) => {
      if (!img.complete || img.naturalWidth === 0) errors.push(`Broken image in #${activeScene.id}`);
    });

    const capBox = $("captionBox");
    const capRect = capBox && capBox.innerHTML.trim() ? capBox.getBoundingClientRect() : null;
    const checkSelectors = [".headline", ".subtext", ".step-card", ".tl-item", ".sig-card", ".reticle-card", ".quote-block", ".solar-hud", ".ed-title", ".ed-ledger-row", ".ed-margin-note", ".pro-title", ".pro-sig-row", ".pro-target-card", ".pro-hud-bot", ".hp-title", ".hp-tl-row", ".hp-dossier", ".hp-hud-bot"];
    activeScene.querySelectorAll(checkSelectors.join(",")).forEach((el) => {
      if (!vis(el)) return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      if (r.left < -6 || r.right > W + 6 || r.top < -6 || r.bottom > H + 6) {
        warnings.push(`Edge clip on ${el.className} in #${activeScene.id}`);
      }
      if (capRect && overlaps(r, capRect, 6)) {
        warnings.push(`Caption overlap with ${el.className} in #${activeScene.id}`);
      }
    });
    return { ok: errors.length === 0, scene: activeScene.id, errors, warnings };
  };

  // WYSIWYG iframe bridge for Reel Studio UI
  window.addEventListener("message", (e) => {
    const msg = e.data;
    if (!msg || typeof msg !== "object") return;
    if (msg.type === "cinema:init") {
      const info = window.__init(msg.cfg);
      window.__seek(msg.t || 0.8);
      window.parent?.postMessage({ type: "cinema:ready", ...info }, "*");
    } else if (msg.type === "cinema:seek") {
      window.__seek(Number(msg.t) || 0);
    }
  });
})();
