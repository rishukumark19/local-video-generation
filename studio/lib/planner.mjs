import { FORMATS } from "./catalog.mjs";

function clampScenes(scenes, totalSeconds) {
  const safe = (Array.isArray(scenes) ? scenes : []).filter((s) => s && typeof s === "object").slice(0, 12);
  if (!safe.length) return [];
  const rawSum = safe.reduce((acc, s) => acc + (Number(s.duration) || 5), 0) || 1;
  const factor = totalSeconds / rawSum;
  return safe.map((s, idx) => ({
    id: s.id || `s${idx + 1}`,
    shot: typeof s.shot === "string" ? s.shot : "title",
    headline: String(s.headline || "").trim().slice(0, 60),
    subtext: String(s.subtext || "").trim().slice(0, 120),
    items: Array.isArray(s.items) ? s.items.map((x) => String(x).slice(0, 60)).slice(0, 5) : [],
    labels: Array.isArray(s.labels) ? s.labels.map((x) => String(x).slice(0, 32)).slice(0, 3) : [],
    narration: String(s.narration || "").trim().slice(0, 360),
    query: String(s.query || "").trim().slice(0, 80),
    duration: Math.max(2.5, Math.round((Number(s.duration) || 5) * factor * 10) / 10),
    imageUrl: s.imageUrl || "",
    credit: s.credit || "",
    clipUrl: s.clipUrl || "",
    aiImage: Boolean(s.aiImage),
    speaker: s.speaker || (idx % 2 === 0 ? "bobo" : "chip"),
    // Pass through optional Cinema v5 visual-direction fields cleanly
    ...(s.kicker ? { kicker: String(s.kicker).slice(0, 48) } : {}),
    ...(s.unit ? { unit: String(s.unit).slice(0, 24) } : {}),
    ...(s.textPos ? { textPos: s.textPos === "bottom" ? "bottom" : "top" } : {}),
    ...(s.compareFit ? { compareFit: s.compareFit === "contain" ? "contain" : "cover" } : {}),
    ...(typeof s.focusX === "number" ? { focusX: Math.max(0, Math.min(1, s.focusX)) } : {}),
    ...(typeof s.focusY === "number" ? { focusY: Math.max(0, Math.min(1, s.focusY)) } : {}),
    ...(typeof s.imgAspect === "number" ? { imgAspect: s.imgAspect } : {}),
    ...(s.reticleTag ? { reticleTag: String(s.reticleTag).slice(0, 36) } : {}),
    ...(s.reticleLabel ? { reticleLabel: String(s.reticleLabel).slice(0, 42) } : {}),
    ...(s.reticleSub ? { reticleSub: String(s.reticleSub).slice(0, 56) } : {}),
    ...(s.scopeLabel ? { scopeLabel: String(s.scopeLabel).slice(0, 32) } : {}),
    ...(Array.isArray(s.anchors) ? { anchors: s.anchors.slice(0, 3) } : {}),
    ...(s.meterText ? { meterText: String(s.meterText).slice(0, 56) } : {}),
    ...(s.timerLabel ? { timerLabel: String(s.timerLabel).slice(0, 48) } : {}),
    ...(typeof s.timerToSec === "number" ? { timerToSec: s.timerToSec } : {}),
    ...(s.system && typeof s.system === "object" ? { system: s.system } : {}),
    ...(s.solar && typeof s.solar === "object" ? { solar: s.solar } : {}),
    ...(s.flyby && typeof s.flyby === "object" ? { flyby: s.flyby } : {}),
    ...(typeof s.spinLeft === "boolean" ? { spinLeft: s.spinLeft } : {}),
    ...(typeof s.showDot === "boolean" ? { showDot: s.showDot } : {}),
    ...(typeof s.beamAngle === "number" ? { beamAngle: s.beamAngle } : {}),
  }));
}

function buildLocalFallbackPlan({ idea, format = "explainer", mode = "none", length = 30, language = "en" }) {
  const topic = (idea || FORMATS[format]?.defaultIdea || "How photosynthesis works").trim();
  const cleanShort = topic.length > 34 ? topic.slice(0, 34).replace(/\s+\S*$/, "") : topic;
  const keywords = topic
    .replace(/[^\w\s]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 3 && !["what", "when", "with", "from", "that", "this", "your", "about", "into", "works", "days", "three", "five", "life"].includes(w.toLowerCase()));
  const qMain = keywords.slice(0, 3).join(" ") || topic;

  const langNote = language === "hi" ? " (Hindi demo narration)" : "";

  if (mode === "animated") {
    return clampScenes([
      { shot: "wide", headline: cleanShort, subtext: "Quick animated breakdown", narration: `${topic}. Wait, is that actually true?`, query: qMain, duration: 5, speaker: "bobo" },
      { shot: "full", headline: "Here is the twist", narration: `Most people assume one simple reason, but the real story is way more interesting${langNote}.`, query: `${qMain}`, duration: 6 },
      { shot: "close", headline: "Wait, really?", narration: "Okay, break it down into three simple parts so it actually clicks.", duration: 5, speaker: "chip" },
      { shot: "steps", headline: "How it works", items: ["Spot the trigger", "Understand the shift", "See the payoff"], narration: "First spot the trigger, then see the shift, and finally the payoff.", duration: 6 },
      { shot: "card", headline: "Key takeaway", subtext: qMain, narration: "Once you see this pattern once, you notice it everywhere.", query: `${qMain} closeup`, duration: 4 },
      { shot: "split", headline: "Mind blown.", narration: "Pretty wild, right? Completely changes how you look at it.", duration: 4, speaker: "bobo" },
    ], length);
  }

  if (format === "travel") {
    return clampScenes([
      { shot: "full", headline: cleanShort, subtext: "A fast itinerary", narration: `${topic}. Here is how to pace it so you actually enjoy every stop.`, query: qMain, duration: 6 },
      { shot: "map", headline: qMain || "Route overview", subtext: "South → East → North", narration: "Start in the quietest corner early, before the crowds arrive.", query: `${qMain} skyline`, duration: 5 },
      { shot: "card", headline: "First stop", subtext: "Morning light", narration: "Catch the landmarks at sunrise when the light hits cleanly.", query: `${qMain} sunrise`, duration: 6 },
      { shot: "labels", headline: "What to spot", labels: ["Architecture", "Local food", "Hidden lane"], narration: "Look past the main street for the details most travelers walk right past.", query: `${qMain} street`, duration: 6 },
      { shot: "title", headline: "Go slowly.", subtext: "Less checklist, more wonder", narration: "Pick two highlights a day and leave room to wander.", duration: 4 },
    ], length);
  }

  if (format === "list") {
    return clampScenes([
      { shot: "title", headline: cleanShort, subtext: "Quick countdown", narration: `${topic}. Let us run through the ones that actually matter.`, duration: 4.5 },
      { shot: "number", headline: "#1", subtext: "Start with the highest impact", narration: "Number one: focus on the single biggest lever first instead of ten tiny tweaks.", duration: 5.5 },
      { shot: "full", headline: "#2 Keep it simple", narration: "Number two: strip away friction so you can repeat it every single day.", query: qMain, duration: 6 },
      { shot: "list", headline: "Next three", items: ["Measure what moves", "Batch the boring parts", "Review every Sunday"], narration: "Three: measure what moves. Four: batch boring work. Five: review weekly.", duration: 8 },
      { shot: "quote", headline: "Small habits beat big sprints.", subtext: "Save this for later", narration: "Consistency beats intensity every time.", duration: 6 },
    ], length);
  }

  if (format === "talk" || format === "podcast" || mode === "real") {
    return clampScenes([
      { shot: "close", headline: cleanShort, narration: `${topic}. Most mornings go sideways before you even drink coffee.`, duration: 5 },
      { shot: "half", headline: "What usually happens", items: ["Check phone first", "React to messages", "Loudest task wins"], narration: "You wake up and instantly hand your attention to whoever yelled loudest.", duration: 5.5 },
      { shot: "full", headline: "One quiet shift", narration: "Five minutes the night before fixes half the stress tomorrow.", query: "desk lamp notebook evening", duration: 5 },
      { shot: "corner", headline: "3 simple rules", subtext: "Write before bed", narration: "Pick one big task, lay out what you need, and kill small decisions.", query: "coffee morning notebook", duration: 5.5 },
      { shot: "list", headline: "Tonight's plan", items: ["Pick the #1 outcome", "Clear the desk", "Silence notifications"], narration: "One outcome, a clean desk, and zero notifications until noon.", duration: 5 },
      { shot: "title", headline: "No debate.\nStart.", subtext: "Run the plan on autopilot", narration: "When morning comes, there is no debate. You just start.", duration: 4 },
    ], length);
  }

  if (format === "any") {
    return clampScenes([
      { shot: "full", headline: cleanShort, subtext: "Scene 1", narration: `${topic}. Picture this first thing in the morning.`, query: qMain, duration: 6, aiImage: true },
      { shot: "card", headline: "Plot twist", subtext: "Unexpected detail", narration: "Every ordinary routine turns absurd when you zoom in close.", query: `${qMain} illustration`, duration: 6, aiImage: true },
      { shot: "labels", headline: "Closer look", labels: ["Detail one", "Detail two", "The catch"], narration: "Notice the tiny clues tucked into the background of the scene.", query: `${qMain} city`, duration: 6, aiImage: true },
      { shot: "full", headline: "Climax", narration: "And right when it seems impossible, everything clicks into place.", query: `${qMain} sunset`, duration: 6, aiImage: true },
      { shot: "title", headline: "Worth it.", subtext: "Made with stills + slow zoom", narration: "Not bad for zero video-gen API calls.", duration: 6 },
    ], length);
  }

  // Default: modern Cinema v3 explainer / story / montage using stack, chart, compare, steps, quote
  return clampScenes([
    { shot: "full", headline: cleanShort, subtext: "The 30-second breakdown", narration: `${topic}. It sounds complicated until you see how it actually works.`, query: qMain, duration: 4.6 },
    { shot: "number", headline: "3x", subtext: "Simpler once you break it into steps", narration: "Think of it in three simple moving parts instead of one black box.", duration: 3.8 },
    { shot: "labels", headline: "Look closer", labels: ["Input", "Engine", "Output"], narration: "Every part feeds the next in a tight, repeatable loop.", query: `${qMain}`, duration: 4.6 },
    { shot: "stack", headline: "Key moments", items: ["Overview", "Close-up", "Result"], narration: "Look at the details side by side and the pattern jumps right out.", query: `${qMain}`, duration: 4.8 },
    { shot: "chart", headline: "What matters most", items: ["Core concept: 85%", "Timing: 70%", "Polish: 92%"], narration: "Get the core concept right first, then layer timing and polish on top.", duration: 4.6 },
    { shot: "steps", headline: "Three steps", items: ["Spot the signal", "Transform the input", "Deliver the result"], narration: "Spot the signal, transform the input, and ship the result.", duration: 4.6 },
    { shot: "quote", headline: "Simple systems scale.", subtext: "Built 100% locally at ₹0", narration: "And that is the whole mechanism in thirty seconds.", duration: 3.5 },
  ], length);
}

async function generateWithOllama({ idea, format, mode, length, language, ollamaUrl, ollamaModel }) {
  const base = ollamaUrl.replace(/\/+$/, "");
  const allowedShots = "title, number, list, steps, quote, dust_quote, map, full, card, stack, compare, orbital_compare, focus_loupe, radial_system, signal_timeline, chart, timeline, labels";
  const prompt = `Return ONLY valid JSON {"scenes":[...]} for a ${length}s vertical reel about "${idea}" (format: ${format}, language: ${language}).
Each scene object: {"shot": one of [${allowedShots}], "headline": "<=5 words", "subtext": "<=7 words", "items": ["optional 2-3 bullets or chart 'Label: 85%'"], "labels": ["optional 3 short labels"], "narration": "1 concise spoken sentence", "query": "2-3 English stock photo keywords", "duration": number}.
Target 5 to 7 scenes total.`;
  const res = await fetch(`${base}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: ollamaModel, prompt, stream: false, format: "json" }),
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) throw new Error(`Ollama returned ${res.status}`);
  const data = await res.json();
  const parsed = JSON.parse(String(data.response || "{}").trim());
  const scenes = clampScenes(parsed.scenes, length);
  if (!scenes.length) throw new Error("Ollama returned empty scenes");
  return { source: "ollama-local (free)", model: ollamaModel, estimatedCostUsd: 0, scenes };
}

export async function generateReelPlan({ idea, format, mode, length, language, model = "google/gemini-2.5-flash", openRouterKey = "", ollamaUrl = "", ollamaModel = "" }) {
  if (!openRouterKey && ollamaUrl && ollamaModel) {
    try {
      return await generateWithOllama({ idea, format, mode, length, language, ollamaUrl, ollamaModel });
    } catch {
      // Fallback cleanly to deterministic planner
    }
  }
  if (!openRouterKey) {
    return {
      source: "local-template",
      model: "smart-v3-planner (₹0, no API key)",
      estimatedCostUsd: 0,
      scenes: buildLocalFallbackPlan({ idea, format, mode, length, language }),
    };
  }

  const allowedShots = mode === "real"
    ? "title, number, list, steps, quote, map, full, card, stack, compare, orbital_compare, focus_loupe, chart, timeline, labels, close, medium, side, corner, half, split"
    : mode === "animated"
      ? "title, number, list, steps, quote, full, card, labels, wide, close, split"
      : "title, number, list, steps, quote, dust_quote, map, full, card, stack, compare, orbital_compare, focus_loupe, radial_system, signal_timeline, chart, timeline, labels";

  const systemPrompt = `You are a short-form vertical video director. Return ONLY valid JSON (no markdown fences) matching:
{
  "scenes": [
    {
      "shot": one of [${allowedShots}],
      "headline": short punchy overlay title (<= 6 words),
      "subtext": optional short subtitle (<= 8 words),
      "items": optional array of 2-4 concise bullets (used by list/steps/half),
      "labels": optional array of 2-3 callout labels (used by labels),
      "narration": spoken script for this scene (concise, natural),
      "query": concise 2-4 word photo search query for Wikimedia/Pexels/AI image (empty if pure text card),
      "duration": seconds (number),
      "speaker": "bobo" or "chip" (only for animated mode),
      "aiImage": boolean (true only when format is "any" or stylized fantasy impossible on stock photos)
    }
  ]
}
Target total duration: ${length} seconds across ${length <= 35 ? "5 to 7" : length <= 65 ? "8 to 10" : "10 to 12"} scenes.
Language for headline/subtext/items/labels/narration: ${language}. Keep "query" in English for best stock search results.
Optimize for low cost: interleave free graphic cards (title/list/steps/number/quote/map) and stock photo scenes (full/card/labels) with talking-avatar shots (keep avatar shots <= 50% of duration in "real" mode).`;

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${openRouterKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "http://localhost:4173",
      "X-Title": "Reel Studio Local",
    },
    body: JSON.stringify({
      model,
      temperature: 0.7,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Format: ${format}\nMode: ${mode}\nIdea/Script:\n${idea}` },
      ],
    }),
    signal: AbortSignal.timeout(30000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`OpenRouter error (${res.status}): ${errText.slice(0, 220)}`);
  }

  const data = await res.json();
  const raw = data?.choices?.[0]?.message?.content || "{}";
  const cleaned = raw.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
  const parsed = JSON.parse(cleaned);
  const usage = data?.usage || {};
  const scenes = clampScenes(parsed.scenes, length);
  if (!scenes.length) throw new Error("OpenRouter returned empty scenes");

  return {
    source: "openrouter",
    model: data?.model || model,
    usage,
    estimatedCostUsd: null,
    scenes,
  };
}
