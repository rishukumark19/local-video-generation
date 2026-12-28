/* Core HTML/SVG scene markup builder and mascot definitions */
(function () {
  const { esc, contrastInk, buildMaskedWords, parseChartItem, parseTimelineItem, clamp, autoFitHeadlineSize } = window.CinemaUtils;

  function buildMascotHtml(speaker, S) {
    if (speaker === "chip") {
      return `<svg width="${260 * S}" height="${300 * S}" viewBox="0 0 260 300">
        <line x1="130" y1="20" x2="130" y2="62" stroke="#334155" stroke-width="8" stroke-linecap="round"/>
        <circle cx="130" cy="18" r="14" fill="#ff9f1c"/>
        <rect x="52" y="58" width="156" height="122" rx="28" fill="#f8fafc" stroke="#cbd5e1" stroke-width="4"/>
        <rect x="70" y="78" width="120" height="82" rx="14" fill="#0f172a"/>
        <g class="m-eyes"><circle cx="104" cy="112" r="13" fill="#38bdf8"/><circle cx="156" cy="112" r="13" fill="#38bdf8"/></g>
        <rect x="108" y="138" width="44" height="10" rx="5" fill="#38bdf8" class="m-mouth"/>
        <rect x="68" y="186" width="124" height="88" rx="22" fill="#e2e8f0" stroke="#cbd5e1" stroke-width="4"/>
        <circle cx="104" cy="228" r="9" fill="#ef4444"/><circle cx="130" cy="228" r="9" fill="#facc15"/><circle cx="156" cy="228" r="9" fill="#22c55e"/>
        <g class="m-arm-l" style="transform-origin:68px 206px"><rect x="30" y="198" width="38" height="16" rx="8" fill="#94a3b8"/><circle cx="28" cy="206" r="15" fill="#f97316"/></g>
        <g class="m-arm-r" style="transform-origin:192px 206px"><rect x="192" y="198" width="38" height="16" rx="8" fill="#94a3b8"/><circle cx="232" cy="206" r="15" fill="#f97316"/></g>
      </svg>`;
    }
    return `<svg width="${260 * S}" height="${300 * S}" viewBox="0 0 260 300">
      <rect x="74" y="24" width="32" height="58" rx="16" fill="#ec4899"/><rect x="154" y="24" width="32" height="58" rx="16" fill="#ec4899"/>
      <rect x="38" y="54" width="184" height="224" rx="92" fill="#f43f8e"/>
      <ellipse cx="130" cy="202" rx="56" ry="48" fill="#fbcfe8"/>
      <g class="m-arm-l" style="transform-origin:42px 150px"><rect x="6" y="138" width="44" height="24" rx="12" fill="#ec4899"/></g>
      <g class="m-arm-r" style="transform-origin:218px 150px"><rect x="210" y="138" width="44" height="24" rx="12" fill="#ec4899"/></g>
      <g class="m-eyes"><circle cx="102" cy="112" r="22" fill="#fff"/><circle cx="158" cy="112" r="22" fill="#fff"/><circle cx="106" cy="112" r="9" fill="#111827"/><circle cx="154" cy="112" r="9" fill="#111827"/></g>
      <ellipse cx="130" cy="148" rx="18" ry="8" fill="#500724" class="m-mouth"/>
      <ellipse cx="88" cy="280" rx="28" ry="16" fill="#6b21a8"/><ellipse cx="172" cy="280" rx="28" ry="16" fill="#6b21a8"/>
    </svg>`;
  }

  function buildSceneMarkup(sc, shot, i, ctx) {
    const { W, H, S, bg, accent, mode, imgPool } = ctx;
    const mainImg = sc.imageDataUrl || sc.imageUrl || "";
    const hasImg = Boolean(mainImg);
    const isMascot = !hasImg && mode === "animated" && ["wide", "close", "medium", "side", "split"].includes(shot);
    const isCenter = ["title", "number", "quote", "dust_quote"].includes(shot);
    const textColor = (hasImg || ["map", "compare", "orbital_compare", "radial_system", "focus_loupe", "craft_flyby", "signal_timeline", "dust_quote"].includes(shot) || isMascot) ? "#ffffff" : contrastInk(bg);

    let html = "";
    if (shot === "craft_flyby") html += `<canvas class="flight-canvas" width="${W}" height="${H}"></canvas>`;
    else if (shot === "signal_timeline") html += `<canvas class="sig-canvas" width="${W}" height="${H}"></canvas>`;
    else if (shot === "dust_quote") html += `<canvas class="mote-canvas" width="${W}" height="${H}"></canvas>`;
    else if (shot === "radial_system") html += `<canvas class="solar-canvas" width="${W}" height="${H}"></canvas>`;
    else if (shot === "focus_loupe" && hasImg) html += `<div class="reticle-stage"><img class="reticle-img" src="${mainImg}" alt="" /><canvas class="reticle-rays" width="${W}" height="${H}"></canvas><div class="scrim is-soft"></div></div>`;
    else if (hasImg && !["stack", "compare", "orbital_compare", "card"].includes(shot)) {
      const isDataShot = ["number", "quote", "steps", "list", "chart", "timeline"].includes(shot);
      html += `<img class="scene-bg ${isDataShot ? "is-backdrop" : ""}" src="${mainImg}" alt="" /><div class="scrim ${isDataShot ? "is-soft" : ""}"></div>`;
    } else if (["stack", "compare", "orbital_compare", "card"].includes(shot) && hasImg) {
      html += `<img class="scene-bg is-backdrop" src="${mainImg}" alt="" /><div class="scrim is-soft"></div>`;
    } else if (shot === "map") {
      html += `<div class="map-grid"></div><div class="ambient"></div>
        <svg viewBox="0 0 ${W} ${H}" style="position:absolute;inset:0;width:100%;height:100%">
          <defs><filter id="glow${i}"><feGaussianBlur stdDeviation="${5 * S}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
          <path d="M ${W * 0.14} ${H * 0.68} Q ${W * 0.48} ${H * 0.34} ${W * 0.85} ${H * 0.56}" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="${4 * S}" stroke-dasharray="${8 * S},${8 * S}" stroke-linecap="round"/>
          <path class="route-fg" d="M ${W * 0.14} ${H * 0.68} Q ${W * 0.48} ${H * 0.34} ${W * 0.85} ${H * 0.56}" fill="none" stroke="${accent}" stroke-width="${4.5 * S}" stroke-linecap="round" filter="url(#glow${i})"/>
          <circle class="map-radar" cx="${W * 0.85}" cy="${H * 0.56}" r="${12 * S}" fill="none" stroke="${accent}" stroke-width="${2.5 * S}"/>
          <circle cx="${W * 0.14}" cy="${H * 0.68}" r="${7 * S}" fill="${accent}"/>
          <circle cx="${W * 0.85}" cy="${H * 0.56}" r="${7 * S}" fill="#fff" stroke="${accent}" stroke-width="${3 * S}"/>
          <g class="map-comet"><circle r="${18 * S}" fill="${accent}" opacity="0.28"/><circle r="${6.5 * S}" fill="#fff" filter="url(#glow${i})"/></g>
        </svg>`;
    } else if (isMascot) {
      html += `<div class="park-bg"><div class="park-sun"></div><div class="park-hill"></div></div><div class="mascot-stage">${buildMascotHtml(sc.speaker || "bobo", S)}</div>`;
    } else {
      html += `<div class="ambient"></div>`;
    }

    const headPosClass = isCenter ? "is-center" : (["full", "craft_flyby"].includes(shot) && sc.textPos === "bottom" ? "is-bottom-lead" : "");
    html += `<div class="head-wrap ${headPosClass}" style="color:${textColor}">`;
    const eyebrowText = sc.kicker || sc.chapter || "";
    if (eyebrowText) html += `<div class="eyebrow">${esc(eyebrowText)}</div>`;

    if (shot === "number") {
      const rArc = 148 * S, circ = 2 * Math.PI * rArc;
      html += `<div class="num-stage">
        <svg class="num-arc" viewBox="0 0 ${336 * S} ${336 * S}">
          <circle cx="${168 * S}" cy="${168 * S}" r="${rArc}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="${3 * S}"/>
          <circle class="num-arc-fg" cx="${168 * S}" cy="${168 * S}" r="${rArc}" fill="none" stroke="${accent}" stroke-width="${4 * S}" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${circ.toFixed(1)}" data-circ="${circ.toFixed(1)}"/>
        </svg>
        <div class="num-hero" data-raw="${esc(sc.headline)}">${esc(sc.headline)}</div>
        ${sc.unit ? `<div class="num-unit">${esc(sc.unit)}</div>` : ""}
      </div>`;
      if (sc.subtext) html += `<p class="subtext" style="max-width:86%">${esc(sc.subtext)}</p>`;
    } else if (shot === "quote" || shot === "dust_quote") {
      const qSize = autoFitHeadlineSize(sc.headline, 42, true, 32);
      html += `<div class="quote-block" style="${shot === "dust_quote" ? `margin-top:${100 * S}px` : ""}">
        <div class="quote-glyph">“</div>
        <h1 class="quote-line" style="font-size:${qSize * S}px">${esc(sc.headline)}</h1>
        <div class="quote-underline quote-sheen"></div>
        ${sc.subtext ? `<div class="quote-attr">${esc(sc.subtext)}</div>` : ""}
      </div>`;
    } else {
      const basePx = isCenter ? 60 : ["focus_loupe", "radial_system", "signal_timeline", "craft_flyby", "orbital_compare"].includes(shot) ? 42 : 48;
      const fSize = autoFitHeadlineSize(sc.headline, basePx, isCenter, 22);
      if (sc.headline) html += `<h1 class="headline" style="font-size:${fSize * S}px">${buildMaskedWords(sc.headline)}</h1>`;
      if (["full", "craft_flyby"].includes(shot) && sc.headline) html += `<div class="head-rule"></div>`;
      if (sc.subtext) html += `<p class="subtext">${esc(sc.subtext)}</p>`;
    }
    html += `</div>`;

    if (shot === "radial_system") {
      const o = sc.system || sc.solar || {};
      html += `<div class="solar-hud">
        <div><div class="hud-metric-lbl">${esc(o.lblA || "DISTANCE")}</div><div class="hud-metric-val is-accent v-dist">0.00</div></div>
        <div><div class="hud-metric-lbl">${esc(o.lblB || "RANGE")}</div><div class="hud-metric-val v-au">1.0</div></div>
        <div style="text-align:right"><div class="hud-metric-lbl">${esc(o.lblC || "YEAR")}</div><div class="hud-metric-val v-yr">${esc(o.fromYear ?? 1977)}</div></div>
      </div>`;
    }
    if (shot === "craft_flyby") {
      const o = sc.flyby || {};
      html += `<div class="flight-hud">
        <div><div class="hud-metric-lbl">${esc(o.lblLeft || "VELOCITY")}</div><div class="hud-metric-val">${esc(o.valLeft || "17.0 km/s")}</div></div>
        <div style="text-align:center"><div class="hud-metric-lbl">${esc(o.lblMid || "SLEW")}</div><div class="hud-metric-val is-accent fh-yaw">0°</div></div>
        <div style="text-align:right"><div class="hud-metric-lbl">${esc(o.lblRight || "STATUS")}</div><div class="hud-metric-val fh-st" style="font-size:${13 * S}px">${esc(o.statusStart || "CRUISING")}</div></div>
      </div>`;
    }
    if (shot === "signal_timeline" && sc.items?.length) {
      html += `<div class="sig-items">`;
      sc.items.slice(0, 4).forEach((raw, k) => {
        const it = parseTimelineItem(raw, k);
        html += `<div class="sig-card" data-ti="${k}"><div class="tl-year">${esc(it.year)}</div><div class="tl-desc" style="font-size:${16.5 * S}px">${esc(it.desc)}</div></div>`;
      });
      html += `</div><div class="sig-foot"><span>${esc(sc.timerLabel || "SIGNAL TRAVEL TIME")}</span><span class="sig-timer">00:00:00</span></div>`;
    }
    if (shot === "focus_loupe" && hasImg) {
      html += `<svg class="reticle-svg" viewBox="0 0 ${W} ${H}">
        <g class="rt-ring-outer" opacity="0"><circle r="${54 * S}" fill="none" stroke="${accent}" stroke-width="${1.6 * S}" stroke-dasharray="${18 * S} ${10 * S}"/><circle r="${36 * S}" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="${1.2 * S}"/></g>
        <g class="rt-cross" opacity="0"><line x1="${-68 * S}" y1="0" x2="${-22 * S}" y2="0" stroke="${accent}" stroke-width="${1.6 * S}"/><line x1="${22 * S}" y1="0" x2="${68 * S}" y2="0" stroke="${accent}" stroke-width="${1.6 * S}"/><line x1="0" y1="${-68 * S}" x2="0" y2="${-22 * S}" stroke="${accent}" stroke-width="${1.6 * S}"/><line x1="0" y1="${22 * S}" x2="0" y2="${68 * S}" stroke="${accent}" stroke-width="${1.6 * S}"/></g>
        <circle class="rt-pulse" r="${12 * S}" fill="none" stroke="${accent}" stroke-width="${2 * S}" opacity="0"/>
        <line class="rt-lead" stroke="${accent}" stroke-width="${1.8 * S}" opacity="0"/>
        <circle class="rt-lead-dot" r="${3.5 * S}" fill="${accent}" opacity="0"/>
      </svg>
      <div class="reticle-loupe" style="opacity:0"><img class="reticle-loupe-img" src="${mainImg}" alt="" /><svg class="reticle-loupe-cross" viewBox="0 0 100 100"><circle cx="50" cy="50" r="16" fill="none" stroke="${accent}" stroke-width="1.6" stroke-dasharray="4 3"/><line x1="50" y1="0" x2="50" y2="30" stroke="rgba(255,255,255,0.4)" stroke-width="1"/><line x1="50" y1="70" x2="50" y2="100" stroke="rgba(255,255,255,0.4)" stroke-width="1"/><line x1="0" y1="50" x2="30" y2="50" stroke="rgba(255,255,255,0.4)" stroke-width="1"/><line x1="70" y1="50" x2="100" y2="50" stroke="rgba(255,255,255,0.4)" stroke-width="1"/></svg></div>
      <div class="reticle-card" style="opacity:0"><div class="reticle-card-tag">${esc(sc.reticleTag || "OPTICAL ZOOM")}</div><div class="reticle-card-title">${esc(sc.reticleLabel || "TARGET LOCKED")}</div>${sc.reticleSub ? `<div class="reticle-card-sub">${esc(sc.reticleSub)}</div>` : ""}</div>
      ${sc.showScope === false ? "" : `<canvas class="reticle-scope" width="${176 * S}" height="${58 * S}"></canvas>`}`;
    }
    if (hasImg && shot === "card") {
      html += `<div class="polaroid-wrap">${sc.tape ? `<div class="polaroid-tape"></div>` : ""}<img class="polaroid-img" src="${mainImg}" alt="" /><div class="polaroid-cap">${esc(sc.caption || sc.subtext || sc.headline || "")}</div></div>`;
    }
    if (shot === "stack") {
      const extras = (sc.extraImages || []).filter(Boolean);
      const imgs = [mainImg, extras[0] || imgPool[0], extras[1] || imgPool[1] || imgPool[0]].filter(Boolean);
      const caps = sc.items?.length ? sc.items : [sc.labels?.[0] || "", sc.labels?.[1] || "", sc.labels?.[2] || ""];
      [{ x: 9, y: 31, rot: -7 }, { x: 40, y: 40, rot: 6 }, { x: 18, y: 52, rot: -2.5 }].forEach((sl, k) => {
        if (!imgs[k]) return;
        html += `<div class="stack-card" data-sk="${k}" data-rot="${sl.rot}" style="left:${sl.x}%;top:${sl.y}%"><img src="${imgs[k]}" alt="" /><div class="stack-cap">${esc(caps[k] || "")}</div></div>`;
      });
    }
    if (shot === "compare" || shot === "orbital_compare") {
      const imgA = mainImg || imgPool[0] || "";
      const imgB = (sc.extraImages || [])[0] || imgPool.find((u) => u !== imgA) || imgA;
      const fitCls = sc.compareFit === "contain" ? "is-contain" : "";
      html += `<div class="compare-wrap">
        <img class="compare-img ${fitCls}" src="${imgB}" alt="" />
        <div class="compare-top"><img class="compare-img compare-spin ${fitCls}" src="${imgA}" alt="" /></div>
        <div class="compare-bar"><div class="compare-handle">‹ ›</div></div>
        <div class="compare-tag" style="left:${12 * S}px">${esc(sc.labels?.[0] || "Before")}</div>
        <div class="compare-tag" style="right:${12 * S}px">${esc(sc.labels?.[1] || "After")}</div>
      </div>`;
      if (shot === "orbital_compare") {
        html += `<canvas class="scale-overlay" width="${W}" height="${H}"></canvas><div class="scale-meter">${esc(sc.meterText || `${sc.labels?.[0] || "A"} ↔ ${sc.labels?.[1] || "B"}`)}</div>`;
      }
    }
    if (shot === "chart") {
      const rows = (sc.items?.length ? sc.items : ["Efficiency: 92%", "Speed: 74%", "Cost cut: 88%"]).slice(0, 4).map(parseChartItem);
      const maxVal = Math.max(1, ...rows.map((r) => r.val));
      html += `<div class="chart-wrap">`;
      rows.forEach((r, k) => {
        const pct = clamp(r.val / maxVal, 0.08, 1) * 100;
        html += `<div class="chart-row" data-ci="${k}" data-pre="${esc(r.pre)}" data-val="${r.val}" data-suf="${esc(r.suf)}"><div class="chart-top"><span>${esc(r.label)}</span><span class="chart-val">${esc(r.pre)}0${esc(r.suf)}</span></div><div class="chart-track"><div class="chart-fill" style="width:${pct.toFixed(1)}%"></div></div></div>`;
      });
      html += `</div>`;
    }
    if (shot === "timeline" && sc.items?.length) {
      html += `<div class="tl-wrap"><div class="tl-rail"><div class="tl-rail-fg"></div></div>`;
      sc.items.slice(0, 4).forEach((raw, k) => {
        const it = parseTimelineItem(raw, k);
        html += `<div class="tl-item" data-ti="${k}"><span class="tl-node"></span><div class="tl-year">${esc(it.year)}</div><div class="tl-desc">${esc(it.desc)}</div></div>`;
      });
      html += `</div>`;
    }
    if (["list", "steps", "half"].includes(shot) && sc.items?.length) {
      html += `<div class="cards-col">`;
      sc.items.slice(0, 4).forEach((item, k) => {
        if (k > 0 && shot === "steps") html += `<div class="step-conn" data-ci="${k}"></div>`;
        html += `<div class="step-card" data-si="${k}"><span class="step-num">0${k + 1}</span><span class="step-text">${esc(item)}</span></div>`;
      });
      html += `</div>`;
    }
    if (shot === "labels" && sc.labels?.length) {
      const defA = [{ ax: 0.36, ay: 0.42, px: 0.07, py: 0.33 }, { ax: 0.64, ay: 0.54, px: 0.50, py: 0.46 }, { ax: 0.44, ay: 0.64, px: 0.08, py: 0.68 }];
      const anchors = Array.isArray(sc.anchors) && sc.anchors.length ? sc.anchors : defA;
      html += `<div class="callout-layer"><svg viewBox="0 0 ${W} ${H}" style="position:absolute;inset:0;width:100%;height:100%">`;
      sc.labels.slice(0, 3).forEach((_, k) => {
        const a = anchors[k] || defA[k];
        html += `<line class="co-line" data-li="${k}" x1="${a.ax * W}" y1="${a.ay * H}" x2="${(a.px + 0.14) * W}" y2="${(a.py + 0.022) * H}" stroke="${accent}" stroke-width="${2.2 * S}" stroke-linecap="round"/><circle class="co-dot" data-di="${k}" cx="${a.ax * W}" cy="${a.ay * H}" r="${5.5 * S}" fill="${accent}" stroke="#fff" stroke-width="${2 * S}"/>`;
      });
      html += `</svg>`;
      sc.labels.slice(0, 3).forEach((lbl, k) => {
        const a = anchors[k] || defA[k];
        html += `<div class="callout-pill" data-pi="${k}" style="left:${a.px * 100}%;top:${a.py * 100}%">${esc(lbl)}</div>`;
      });
      html += `</div>`;
    }
    return html;
  }

  window.CinemaCore = { buildSceneMarkup };
})();
