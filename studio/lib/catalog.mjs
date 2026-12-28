// Shared catalog, design tokens, and verified Dec 2026 API pricing constants.

export const FORMATS = {
  talk: { name: "Talk", blurb: "One presenter, cuts to graphics & B-roll", defaultMode: "real", defaultIdea: "Why I plan tomorrow tonight" },
  podcast: { name: "Conversation", blurb: "Two voices back and forth with split cuts", defaultMode: "real", defaultIdea: "Is it worth learning to cook?" },
  explainer: { name: "Explainer", blurb: "How something works, diagrams & CC photos", defaultMode: "none", defaultIdea: "How photosynthesis works" },
  travel: { name: "Travel", blurb: "Real places, map card & photo stacks", defaultMode: "none", defaultIdea: "Three days in Kyoto" },
  story: { name: "Story", blurb: "True story told with photos & big titles", defaultMode: "none", defaultIdea: "The man who sold the Eiffel Tower" },
  list: { name: "Top list", blurb: "Quick countdown with numbered cards", defaultMode: "none", defaultIdea: "Five foods that keep you full" },
  montage: { name: "Montage", blurb: "Visual cuts only, minimal/no voice", defaultMode: "none", defaultIdea: "The most beautiful trains in the world" },
  any: { name: "Anything", blurb: "AI-illustrated scenes with slow zoom", defaultMode: "none", defaultIdea: "A day in the life of a dragon in New York" },
};

export const MODES = {
  none: { name: "Faceless (₹0 video API)", blurb: "Photos, diagrams, typography & Ken Burns" },
  animated: { name: "Animated Mascot (₹0 video API)", blurb: "Simple vector/3D-style character (Bobo / Chip)" },
  real: { name: "Talking Avatar (Runway API)", blurb: "Hybrid talking-head clips + cutaways" },
};

export const SHOTS = {
  title: { name: "Big words", needsImage: false },
  number: { name: "Big number", needsImage: false },
  list: { name: "List", needsImage: false },
  steps: { name: "Steps", needsImage: false },
  quote: { name: "Quote", needsImage: false },
  map: { name: "Map", needsImage: false },
  full: { name: "Full picture", needsImage: true },
  card: { name: "Picture card", needsImage: true },
  stack: { name: "Photo stack (3)", needsImage: true },
  compare: { name: "Split compare", needsImage: true },
  chart: { name: "Bar chart", needsImage: false },
  reticle: { name: "Zoom & lock-on reticle", needsImage: true },
  focus_loupe: { name: "Focus Loupe (Zoom + scan)", needsImage: true },
  solar: { name: "Animated solar system flyby", needsImage: false },
  radial_system: { name: "Radial System / Orbits", needsImage: false },
  voyager_flight: { name: "Animated spacecraft flyby", needsImage: false },
  craft_flyby: { name: "Craft Flyby (animated)", needsImage: false },
  signal_beam: { name: "Animated signal timeline", needsImage: false },
  signal_timeline: { name: "Signal Timeline (carrier wave)", needsImage: false },
  scale_orbit: { name: "Animated orbital compare", needsImage: true },
  orbital_compare: { name: "Orbital Compare (animated split)", needsImage: true },
  mote_finale: { name: "Animated sunbeam dust finale", needsImage: false },
  dust_quote: { name: "Dust Beam Quote Finale", needsImage: false },
  timeline: { name: "Timeline rail", needsImage: false },
  photo_chapter: { name: "Editorial · Film Photo Opener", needsImage: true },
  paper_table: { name: "Editorial · Paper Table Map", needsImage: true },
  grease_pencil: { name: "Editorial · Grease-Pencil Circle Zoom", needsImage: true },
  print_timeline: { name: "Editorial · Ruled Ledger Timeline", needsImage: false },
  darkroom_diptych: { name: "Editorial · Darkroom Contact Sheet", needsImage: true },
  letterpress_finale: { name: "Editorial · Letterpress Quote Finale", needsImage: false },
  flyby_pro: { name: "Pro · Spacecraft VFX Flyby", needsImage: true },
  solar_pro: { name: "Pro · 3D-Shaded Solar System", needsImage: false },
  loupe_pro: { name: "Pro · Optical Loupe & Luminance", needsImage: true },
  signal_pro: { name: "Pro · Harmonic Signal Timeline", needsImage: false },
  compare_pro: { name: "Pro · Atmospheric Orbital Compare", needsImage: true },
  finale_pro: { name: "Pro · Volumetric Sunbeam Finale", needsImage: false },
  heist_open: { name: "Thriller · Gallery Spotlight Opener", needsImage: true },
  heist_blueprint: { name: "Thriller · Animated Escape Blueprint", needsImage: false },
  heist_suspect: { name: "Thriller · Mugshot Dossier & Loupe", needsImage: true },
  heist_timeline: { name: "Thriller · Harmonic Evidence Timeline", needsImage: false },
  heist_compare: { name: "Thriller · Empty Wall Split Wipe", needsImage: true },
  heist_finale: { name: "Thriller · Newspaper Spotlight Finale", needsImage: true },
  labels: { name: "Picture + labels", needsImage: true },
  close: { name: "Talking close", needsImage: false, avatar: true },
  medium: { name: "Talking medium", needsImage: false, avatar: true },
  side: { name: "Talking side", needsImage: false, avatar: true },
  corner: { name: "Avatar PiP + picture", needsImage: true, avatar: true },
  half: { name: "Half card + avatar", needsImage: false, avatar: true },
  split: { name: "Two-way split", needsImage: false, avatar: true },
  wide: { name: "Wide room", needsImage: false, avatar: true },
};

export const LANGUAGES = {
  en: "English",
  hi: "हिन्दी (Hindi)",
  es: "Español",
  fr: "Français",
  de: "Deutsch",
  it: "Italiano",
  pt: "Português",
  nl: "Nederlands",
  pl: "Polski",
  sv: "Svenska",
  da: "Dansk",
  no: "Norsk",
  fi: "Suomi",
  cs: "Čeština",
  ro: "Română",
  hu: "Magyar",
};

export const KOKORO_VOICES = [
  { id: "am_michael:0.65+bm_fable:0.35", label: "Storyteller Blend (Michael + Fable · Warmest)" },
  { id: "af_heart", label: "Heart (Kokoro #1 · Most human female)" },
  { id: "am_puck", label: "Puck (Expressive conversational male)" },
  { id: "am_onyx", label: "Onyx (Deep velvet narrator male)" },
  { id: "am_michael", label: "Michael (Warm documentary male)" },
  { id: "bm_fable", label: "Fable (British storyteller male)" },
  { id: "bm_george", label: "George (British documentary male)" },
  { id: "af_bella", label: "Bella (Bright warm female)" },
];

export const EDGE_VOICES = [
  { id: "en-US-GuyNeural", label: "Guy (Documentary male · EN · reliable)" },
  { id: "en-US-ChristopherNeural", label: "Christopher (Crisp male · EN)" },
  { id: "en-GB-RyanNeural", label: "Ryan (British male · EN-GB)" },
  { id: "en-GB-SoniaNeural", label: "Sonia (British female · EN-GB)" },
  { id: "en-US-AriaNeural", label: "Aria (Explainer female · EN)" },
  { id: "en-US-AvaMultilingualNeural", label: "Ava (Friendly female · EN)" },
  { id: "en-US-AndrewMultilingualNeural", label: "Andrew (Warm male · EN)" },
  { id: "en-IN-NeerjaExpressiveNeural", label: "Neerja (Indian English · EN-IN)" },
  { id: "hi-IN-MadhurNeural", label: "Madhur (Hindi male · HI)" },
  { id: "hi-IN-SwaraNeural", label: "Swara (Hindi female · HI)" },
];

export const FONTS = {
  sans: { label: "Clean", family: "Noto Sans", css: "'Noto Sans', system-ui, sans-serif" },
  serif: { label: "Classic", family: "Noto Serif", css: "'Noto Serif', Georgia, serif" },
  round: { label: "Friendly", family: "Noto Sans", css: "'Noto Sans', system-ui, sans-serif" },
  tall: { label: "Loud", family: "Nimbus Sans Narrow", css: "'Nimbus Sans Narrow', Impact, sans-serif" },
  wide: { label: "Wide", family: "Noto Sans", css: "'Noto Sans', system-ui, sans-serif" },
  mono: { label: "Typewriter", family: "DejaVu Sans Mono", css: "'DejaVu Sans Mono', monospace" },
  elegant: { label: "Elegant", family: "Noto Serif", css: "'Noto Serif', Georgia, serif" },
  hand: { label: "Handwritten", family: "Noto Serif", css: "'Noto Serif', Georgia, serif" },
  comic: { label: "Comic", family: "Nimbus Sans Narrow", css: "'Nimbus Sans Narrow', Impact, sans-serif" },
};

export const CAPTION_STYLES = {
  pop: "Word highlight",
  box: "Box",
  outline: "Outline",
  plain: "Plain",
  marker: "Marker",
  one: "One word",
  strip: "Dark strip",
  neon: "Neon",
  none: "Off",
};

export const GRADES = {
  clean: { label: "Clean", css: "contrast(1.03) saturate(1.05)", eq: "contrast=1.03:saturation=1.05:brightness=0.0" },
  film: { label: "Film", css: "contrast(1.06) saturate(.95) sepia(.1) brightness(1.04)", eq: "contrast=1.06:saturation=0.92:brightness=0.03" },
  vivid: { label: "Vivid", css: "contrast(1.1) saturate(1.38)", eq: "contrast=1.10:saturation=1.35:brightness=0.0" },
  mono: { label: "B&W", css: "grayscale(1) contrast(1.14)", eq: "contrast=1.14:saturation=0.0:brightness=0.0" },
  retro: { label: "Retro", css: "sepia(.32) saturate(1.2) contrast(.96)", eq: "contrast=0.96:saturation=1.05:brightness=0.02" },
  warm: { label: "Warm", css: "sepia(.16) saturate(1.22) contrast(1.04)", eq: "contrast=1.04:saturation=1.18:brightness=0.02" },
  cool: { label: "Cool", css: "saturate(.92) hue-rotate(-8deg) contrast(1.07)", eq: "contrast=1.07:saturation=0.90:brightness=0.01" },
  faded: { label: "Faded", css: "saturate(.76) contrast(.9) brightness(1.08)", eq: "contrast=0.90:saturation=0.76:brightness=0.06" },
};

export const LOOKS = {
  bold: { name: "Bold", group: "clean", color: "#3b1cf0", accent: "#ffe14a", font: "sans", captions: "pop", finish: "clean" },
  minimal: { name: "Minimal", group: "clean", color: "#f3f1ec", accent: "#ff4d2e", font: "sans", captions: "plain", finish: "clean" },
  fresh: { name: "Fresh", group: "clean", color: "#0f7a4d", accent: "#ffe27a", font: "round", captions: "marker", finish: "clean" },
  studio: { name: "Studio", group: "clean", color: "#ff5a36", accent: "#1d1b4c", font: "sans", captions: "strip", finish: "clean" },
  brief: { name: "Briefing", group: "clean", color: "#10305a", accent: "#ffb703", font: "sans", captions: "strip", finish: "cool" },
  classroom: { name: "Classroom", group: "clean", color: "#ffcf33", accent: "#1f5eff", font: "round", captions: "marker", finish: "clean" },
  loud: { name: "Loud", group: "loud", color: "#ffd60a", accent: "#d42a00", font: "tall", captions: "box", finish: "vivid" },
  gym: { name: "Gym", group: "loud", color: "#e11d2a", accent: "#ffe600", font: "tall", captions: "one", finish: "cool" },
  headline: { name: "Headline", group: "loud", color: "#ff3b1f", accent: "#ffe08a", font: "wide", captions: "pop", finish: "vivid" },
  billboard: { name: "Billboard", group: "loud", color: "#0047ff", accent: "#ffe600", font: "tall", captions: "pop", finish: "clean" },
  stadium: { name: "Stadium", group: "loud", color: "#00a86b", accent: "#fff04d", font: "tall", captions: "one", finish: "vivid" },
  hype: { name: "Hype", group: "loud", color: "#ff2e93", accent: "#d4ff2a", font: "wide", captions: "one", finish: "vivid" },
  playful: { name: "Playful", group: "fun", color: "#7fd8ff", accent: "#e8303f", font: "round", captions: "outline", finish: "vivid" },
  candy: { name: "Candy", group: "fun", color: "#ff9ed2", accent: "#d3125a", font: "round", captions: "pop", finish: "vivid" },
  comic: { name: "Comic", group: "fun", color: "#ffde2e", accent: "#e0133c", font: "comic", captions: "outline", finish: "vivid" },
  scrapbook: { name: "Scrapbook", group: "fun", color: "#efe4cf", accent: "#e25a2b", font: "hand", captions: "box", finish: "warm" },
  doodle: { name: "Doodle", group: "fun", color: "#fffdf5", accent: "#ff4d6d", font: "hand", captions: "marker", finish: "clean" },
  party: { name: "Party", group: "fun", color: "#7a2cff", accent: "#ffd21f", font: "comic", captions: "one", finish: "vivid" },
  calm: { name: "Calm", group: "elegant", color: "#e9e5df", accent: "#6b7d6e", font: "serif", captions: "plain", finish: "faded" },
  luxe: { name: "Luxe", group: "elegant", color: "#141210", accent: "#d4af37", font: "elegant", captions: "plain", finish: "warm" },
  magazine: { name: "Magazine", group: "elegant", color: "#ffffff", accent: "#111111", font: "serif", captions: "strip", finish: "clean" },
  gallery: { name: "Gallery", group: "elegant", color: "#f7f7f5", accent: "#222222", font: "sans", captions: "plain", finish: "faded" },
  wedding: { name: "Romance", group: "elegant", color: "#f8ede8", accent: "#a66d6d", font: "elegant", captions: "plain", finish: "warm" },
  journal: { name: "Journal", group: "elegant", color: "#f2ece1", accent: "#3d5a45", font: "serif", captions: "box", finish: "film" },
  cinema: { name: "Cinema", group: "film", color: "#0f1419", accent: "#e0a458", font: "serif", captions: "plain", finish: "film" },
  trailer: { name: "Trailer", group: "film", color: "#0b0d12", accent: "#ff4b2b", font: "tall", captions: "one", finish: "cool" },
  archive: { name: "Archive", group: "film", color: "#201c17", accent: "#c7a97b", font: "mono", captions: "strip", finish: "retro" },
  postcard: { name: "Postcard", group: "film", color: "#e6d8c3", accent: "#2a6f97", font: "serif", captions: "box", finish: "warm" },
  tape: { name: "Home tape", group: "film", color: "#1c222e", accent: "#ff9f1c", font: "mono", captions: "box", finish: "retro" },
  noir: { name: "Noir", group: "film", color: "#0d0d0d", accent: "#e5e5e5", font: "serif", captions: "strip", finish: "mono" },
  night: { name: "Night", group: "tech", color: "#0d1021", accent: "#7c5cff", font: "sans", captions: "neon", finish: "cool" },
  neon: { name: "Neon", group: "tech", color: "#0a0818", accent: "#00f5d4", font: "wide", captions: "neon", finish: "cool" },
  terminal: { name: "Terminal", group: "tech", color: "#09110d", accent: "#39ff14", font: "mono", captions: "box", finish: "cool" },
  arcade: { name: "Arcade", group: "tech", color: "#1a0b2e", accent: "#ffbe0b", font: "comic", captions: "box", finish: "vivid" },
  signal: { name: "Signal", group: "tech", color: "#0b132b", accent: "#ff595e", font: "sans", captions: "strip", finish: "cool" },
  orbit: { name: "Orbit", group: "tech", color: "#0f172a", accent: "#38bdf8", font: "sans", captions: "neon", finish: "cool" },
};

// Published pricing benchmarks (verified Dec 2026)
export const PRICING = {
  usdToInr: 92.6,
  runway: {
    creditUsd: 0.01,
    minDepositUsd: 10,
    avatarVideoCreditsPer3Sec: 1,
    avatarSpeechCreditsPer50Chars: 1,
    avatarMinCredits: 2,
    gen4ImageTurboCredits: 2,
    gen4Image720Credits: 5,
    gen4Image1080Credits: 8,
    gen45VideoCreditsPerSec: 12,
  },
  elevenlabs: {
    flashUsdPer1kChars: 0.04,
    v3UsdPer1kChars: 0.08,
    scribeUsdPerHour: 0.22,
  },
  openrouter: {
    "google/gemini-2.5-flash": { label: "Gemini 2.5 Flash", inputPerM: 0.30, outputPerM: 2.50 },
    "anthropic/claude-haiku-4.5": { label: "Claude Haiku 4.5", inputPerM: 1.00, outputPerM: 5.00 },
    "anthropic/claude-sonnet-4.5": { label: "Claude Sonnet 4.5", inputPerM: 3.00, outputPerM: 15.00 },
  },
};

// Contrast helper (returns #ffffff or #0b0b0c)
function hexToRgb(hex) {
  const clean = (hex || "#3b1cf0").replace("#", "").padEnd(6, "0");
  return [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16) || 0);
}
function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrastInk(bgHex) {
  const l = luminance(bgHex);
  const w = (1 + 0.05) / (l + 0.05);
  const b = (l + 0.05) / (0.003 + 0.05);
  return w >= b ? "#ffffff" : "#0b0b0c";
}
