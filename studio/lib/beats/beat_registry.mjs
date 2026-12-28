// Composable Beat Library v2 — schema & theme presets shared by planner, renderer, and Unsloth GGUF specs.
// Keeps bespoke 13-cut templates untouched while enabling any new topic to use modular Canvas2D beats.

export const THEME_PRESETS = {
  tabloid: {
    id: "tabloid",
    name: "Tabloid Heist",
    bg: "#f3ede1",
    bgDark: "#161412",
    ink: "#111110",
    inkDark: "#f3ede1",
    accent: "#c92a2a",
    accent2: "#f7c948",
    gridColor: "rgba(17,17,16,0.06)",
    fontDisplay: "Anton, Impact, sans-serif",
    fontMono: "JetBrains Mono, ui-monospace, monospace",
  },
  blueprint: {
    id: "blueprint",
    name: "Blueprint Explainer",
    bg: "#f3f6f8",
    bgDark: "#0b192c",
    ink: "#0f2942",
    inkDark: "#eef5fb",
    accent: "#0052cc",
    accent2: "#ff4d2e",
    gridColor: "rgba(0,82,204,0.08)",
    fontDisplay: "Space Grotesk, system-ui, sans-serif",
    fontMono: "JetBrains Mono, ui-monospace, monospace",
  },
  atlas: {
    id: "atlas",
    name: "Abyssal Atlas",
    bg: "#091f2c",
    bgDark: "#06151f",
    ink: "#eef3f1",
    inkDark: "#eef3f1",
    accent: "#53e3c6",
    accent2: "#ff8a3d",
    gridColor: "rgba(83,227,198,0.07)",
    fontDisplay: "Anton, Impact, sans-serif",
    fontMono: "JetBrains Mono, ui-monospace, monospace",
  },
};

export const BEAT_TYPES = {
  photo_stamp: {
    required: ["headline", "narration"],
    optional: ["badge", "subline", "imageKey", "dark", "credit"],
    description: "Archival or real CC/PD photo with slow push, stamped date/badge, and kinetic title.",
  },
  stat_bars: {
    required: ["headline", "narration", "bars"],
    optional: ["badge", "dark", "credit"],
    description: "Animated horizontal/vertical metric comparison bars with rolling counters.",
  },
  depth_gauge: {
    required: ["headline", "narration", "primaryValue", "primaryLabel"],
    optional: ["badge", "compareValue", "compareLabel", "unit", "dark", "credit"],
    description: "Descending depth/altitude scale with live ticker, tracer probe, and reference marker.",
  },
  atlas_routes: {
    required: ["headline", "narration", "nodes"],
    optional: ["badge", "dark", "credit"],
    description: "Sweeping radar atlas connecting labeled hubs with animated traveling light packets.",
  },
  cutaway_layers: {
    required: ["headline", "narration", "layers"],
    optional: ["badge", "dark", "credit"],
    description: "Exploded stacked cross-section layers sliding apart with callout pointers.",
  },
  split_compare: {
    required: ["headline", "narration", "leftLabel", "rightLabel"],
    optional: ["badge", "leftValue", "rightValue", "dark", "credit"],
    description: "Animated head-to-head vertical split comparison card with sweeping divider.",
  },
  shockwave_sim: {
    required: ["headline", "narration"],
    optional: ["badge", "metricLabel", "metricValue", "dark", "credit"],
    description: "Pulsing wave-front / pressure ring simulation with live radial telemetry.",
  },
  map_finale: {
    required: ["headline", "narration"],
    optional: ["badge", "subline", "origin", "destination", "dark", "credit"],
    description: "High-energy packet arc finale resolving into a bold closing thesis.",
  },
};

export function validateStoryboard(beats) {
  const errors = [];
  if (!Array.isArray(beats) || beats.length === 0) {
    return { ok: false, beats: [], errors: ["Storyboard must be a non-empty array of beats."] };
  }
  const normalized = [];
  beats.forEach((raw, idx) => {
    const type = String(raw?.type || "").trim();
    const spec = BEAT_TYPES[type];
    if (!spec) {
      errors.push(`Beat ${idx}: unknown type "${type}".`);
      return;
    }
    for (const key of spec.required) {
      const val = raw[key];
      const missing = val === undefined || val === null || val === "" || (Array.isArray(val) && val.length === 0);
      if (missing) errors.push(`Beat ${idx} (${type}): missing required field "${key}".`);
    }
    normalized.push({
      id: raw.id || `b${idx + 1}_${type}`,
      type,
      duration: Math.max(1.4, Math.min(8.0, Number(raw.duration) || 2.8)),
      dark: Boolean(raw.dark),
      badge: String(raw.badge || "").slice(0, 28),
      headline: String(raw.headline || "").slice(0, 64),
      subline: String(raw.subline || "").slice(0, 96),
      narration: String(raw.narration || "").trim(),
      credit: String(raw.credit || "").slice(0, 64),
      imageKey: String(raw.imageKey || ""),
      bars: Array.isArray(raw.bars) ? raw.bars.slice(0, 5) : [],
      layers: Array.isArray(raw.layers) ? raw.layers.slice(0, 5) : [],
      nodes: Array.isArray(raw.nodes) ? raw.nodes.slice(0, 8) : [],
      primaryValue: Number(raw.primaryValue || 0),
      primaryLabel: String(raw.primaryLabel || ""),
      compareValue: Number(raw.compareValue || 0),
      compareLabel: String(raw.compareLabel || ""),
      unit: String(raw.unit || ""),
      leftLabel: String(raw.leftLabel || ""),
      rightLabel: String(raw.rightLabel || ""),
      leftValue: String(raw.leftValue || ""),
      rightValue: String(raw.rightValue || ""),
      metricLabel: String(raw.metricLabel || ""),
      metricValue: String(raw.metricValue || ""),
      origin: String(raw.origin || ""),
      destination: String(raw.destination || ""),
    });
  });
  return { ok: errors.length === 0, beats: normalized, errors };
}
