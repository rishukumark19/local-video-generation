// Speech Flow Rhythm Analyzer (stress lvl 1/2, pauses short/long/hold, pitch ↗/↘/→, dynamic speed).
// Mirrors short-form viral prosody coaching (hook momentum, dramatic hold before numbers/reveals, crisp landing drop).

const POWER_WORDS = new Set([
  "never", "always", "only", "literally", "actually", "secret", "truth", "biggest",
  "zero", "free", "every", "nothing", "everything", "impossible", "instant", "insane",
  "wait", "stop", "listen", "watch", "look", "wrong", "myth", "mistake", "real",
  "first", "last", "single", "nonstop", "billion", "million", "thousand", "hundred",
  "seconds", "rupees", "years", "percent", "beats", "vanishing", "disappearing", "abort",
  "nearly", "almost", "completely", "finally", "suddenly", "instead", "without", "nobody",
  "everyone", "changed", "breaks", "reboot", "stuck", "faster", "cheaper", "smarter",
]);

const STOP_WORDS = new Set([
  "a", "an", "the", "of", "to", "in", "on", "at", "by", "for", "with", "from", "into",
  "and", "or", "but", "is", "are", "was", "were", "be", "been", "it", "its", "that",
  "this", "these", "those", "you", "your", "we", "our", "they", "their", "as", "if",
]);

const CONTRAST_WORDS = new Set(["but", "however", "yet", "instead", "except", "until", "before", "while", "versus"]);

export const PAUSE_MS = {
  short: 140, // crisp breath at commas / lists
  long: 290,  // clean sentence boundary
  hold: 380,  // dramatic suspense hold at em-dash / question / reveal comma
};

function isNumericToken(w) {
  return /\d/.test(w) || /^(one|two|three|four|five|six|seven|eight|nine|ten|hundred|thousand|million|billion)$/i.test(w.replace(/[^a-z]/gi, ""));
}

export function analyzeSpeechFlow(text, { sceneIdx = 0, totalScenes = 1, shot = "full", targetWpm = 158 } = {}) {
  const raw = String(text || "").trim();
  if (!raw) return { tokens: [], clauses: [], tip: "" };

  // Split into sentence-level tokens keeping punctuation attached
  const words = raw.split(/\s+/).filter(Boolean);
  const tokens = words.map((w, i) => {
    const clean = w.toLowerCase().replace(/[^a-z0-9']/g, "");
    let lvl = 0;
    if (isNumericToken(w) || POWER_WORDS.has(clean)) lvl = 2;
    else if (!STOP_WORDS.has(clean) && clean.length >= 6 && i > 0) lvl = 1;

    let pause = "";
    let arrow = "";

    const endsQ = /\?["']?$/.test(w);
    const endsEx = /!["']?$/.test(w);
    const endsSent = /[.!?]["']?$/.test(w);
    const endsDash = /[—–]["']?$/.test(w) || w === "—" || w === "-";
    const endsComma = /[,;:]["']?$/.test(w);
    const nextW = words[i + 1] ? words[i + 1].toLowerCase().replace(/[^a-z0-9']/g, "") : "";
    const nextIsReveal = isNumericToken(nextW) || CONTRAST_WORDS.has(nextW) || ["secret", "twist", "truth", "never", "zero"].includes(nextW);

    if (endsQ) { pause = "hold"; arrow = "↗"; }
    else if (endsEx) { pause = "long"; arrow = "↗"; }
    else if (endsSent) { pause = i < words.length - 1 ? "long" : ""; arrow = "↘"; }
    else if (endsDash) { pause = "hold"; arrow = "→"; }
    else if (endsComma) { pause = nextIsReveal ? "hold" : "short"; arrow = "→"; }
    else if (i < words.length - 1 && CONTRAST_WORDS.has(nextW) && i >= 3) { pause = "short"; arrow = "→"; }
    else if (i >= 3 && i < words.length - 1 && isNumericToken(nextW) && !isNumericToken(clean) && !["of", "the", "a", "an", "in", "over", "nearly", "about", "roughly", "to"].includes(clean)) {
      pause = "short";
      arrow = "→";
      lvl = Math.max(lvl, 1);
    }

    return { word: w, clean, lvl, pause, arrow };
  });

  // Group tokens into spoken clauses (split at every pause marker) for TTS synthesis!
  // Base speed multiplier scaled around 158 WPM natural reel cadence
  const wpmFactor = Math.max(0.84, Math.min(1.22, targetWpm / 155));
  const clauses = [];
  let buf = [];
  for (let i = 0; i < tokens.length; i++) {
    const tk = tokens[i];
    buf.push(tk);
    if (tk.pause || i === tokens.length - 1) {
      const clauseText = buf.map((t) => t.word).join(" ").trim();
      const hasLvl2 = buf.some((t) => t.lvl === 2);
      const isHook = sceneIdx === 0 && clauses.length === 0;
      const isOutro = sceneIdx === totalScenes - 1 && i === tokens.length - 1;
      const isReveal = shot === "number" || shot === "quote" || tk.pause === "hold";

      // Dynamic speed per clause (faster crisp hook, deliberate reveal, grounded landing)
      let speed = 1.0 * wpmFactor;
      if (isHook) speed = 1.07 * wpmFactor;
      else if (isOutro) speed = 0.93 * wpmFactor;
      else if (hasLvl2 && isReveal) speed = 0.95 * wpmFactor;
      else if (buf.length <= 3) speed = 0.96 * wpmFactor;

      // Subtle prosody pitch/gain cues (in semitones / dB, applied gently in post!)
      let pitchSemi = 0.0;
      if (tk.arrow === "↗" || isHook) pitchSemi = 0.45;
      else if (tk.arrow === "↘" && isOutro) pitchSemi = -0.45;
      else if (hasLvl2 && isReveal) pitchSemi = -0.2;

      const gainDb = hasLvl2 ? 1.4 : isHook ? 0.8 : 0.0;
      const pauseAfterMs = tk.pause ? (PAUSE_MS[tk.pause] || 0) : 0;

      clauses.push({
        text: clauseText,
        tokens: buf,
        speed: Number(speed.toFixed(3)),
        pitchSemi: Number(pitchSemi.toFixed(2)),
        gainDb: Number(gainDb.toFixed(1)),
        pauseAfterMs,
        pauseType: tk.pause || "",
        arrow: tk.arrow || "",
      });
      buf = [];
    }
  }

  let tip = "Steady cadence.";
  if (sceneIdx === 0) tip = "Hook pace (+7% speed, slight ↗ lift) to grab attention in the first 1.5s.";
  else if (shot === "number") tip = "Hold before the number, then land ↘ slower with +1.4 dB punch.";
  else if (shot === "quote") tip = "Slow down and let the final beat breathe (↘ grounding drop).";
  else if (sceneIdx === totalScenes - 1) tip = "Ease down (-7% speed) on the closing takeaway.";
  else if (clauses.some((c) => c.pauseType === "hold")) tip = "Includes deliberate hold pause before key reveal.";

  return { tokens, clauses, tip };
}

// Render concise inline notation string for the UI (e.g., "Your **HEART** // has **NEVER** taken ↘")
export function formatFlowPreview(flow) {
  if (!flow?.tokens?.length) return "";
  return flow.tokens
    .map((t) => {
      const w = t.lvl === 2 ? `**${t.word.toUpperCase()}**` : t.lvl === 1 ? `*${t.word}*` : t.word;
      const p = t.pause === "hold" ? " ⏸" : t.pause === "long" ? " //" : t.pause === "short" ? " /" : "";
      const a = t.arrow ? ` ${t.arrow}` : "";
      return `${w}${a}${p}`;
    })
    .join(" ");
}
