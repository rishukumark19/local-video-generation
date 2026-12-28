import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

// ElevenLabs TTS connector (real API call when user configures ELEVENLABS_API_KEY)
export async function generateElevenLabsTts({ text, apiKey, voiceId = "21m00Tcm4TlvDq8ikWAM", modelId = "eleven_flash_v2_5", outDir }) {
  if (!apiKey) throw new Error("ELEVENLABS_API_KEY is not configured. Open Settings to add it, or upload an MP3/WAV.");
  const cleanText = String(text || "").trim();
  if (!cleanText) throw new Error("Narration text is empty.");

  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "audio/mpeg",
    },
    body: JSON.stringify({
      text: cleanText,
      model_id: modelId,
      voice_settings: { stability: 0.45, similarity_boost: 0.75 },
    }),
    signal: AbortSignal.timeout(45000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`ElevenLabs error (${res.status}): ${body.slice(0, 220)}`);
  }

  fs.mkdirSync(outDir, { recursive: true });
  const file = `tts-${Date.now()}-${crypto.randomBytes(3).toString("hex")}.mp3`;
  const fullPath = path.join(outDir, file);
  fs.writeFileSync(fullPath, Buffer.from(await res.arrayBuffer()));
  return { file, path: fullPath, url: `/outputs/audio/${file}`, chars: cleanText.length, modelId };
}

// Runway Dev API helper: polls task until SUCCEEDED/FAILED
async function pollRunwayTask(taskId, apiKey, maxMs = 120000) {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    const res = await fetch(`https://api.dev.runwayml.com/v1/tasks/${encodeURIComponent(taskId)}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "X-Runway-Version": "2024-11-06",
      },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`Runway task poll error (${res.status}): ${txt.slice(0, 200)}`);
    }
    const data = await res.json();
    if (data.status === "SUCCEEDED") return data;
    if (data.status === "FAILED" || data.status === "CANCELLED") {
      throw new Error(`Runway task ${data.status}: ${data.failure || "unknown error"}`);
    }
    await new Promise((r) => setTimeout(r, 2500));
  }
  throw new Error("Runway task timed out waiting for output");
}

// Runway Image Generation (gen4_image_turbo = 2 credits / image, ~$0.02!)
export async function generateRunwayImage({ prompt, apiKey, model = "gen4_image_turbo", ratio = "720:1280", outDir }) {
  if (!apiKey) throw new Error("RUNWAY_API_KEY is not configured. Open Settings to add it.");
  const res = await fetch("https://api.dev.runwayml.com/v1/text_to_image", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "X-Runway-Version": "2024-11-06",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ promptText: String(prompt || "").slice(0, 900), model, ratio }),
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`Runway image error (${res.status}): ${txt.slice(0, 220)}`);
  }
  const created = await res.json();
  const done = await pollRunwayTask(created.id, apiKey, 90000);
  const outUrl = done?.output?.[0];
  if (!outUrl) throw new Error("Runway returned no image URL");

  const imgRes = await fetch(outUrl, { signal: AbortSignal.timeout(20000) });
  if (!imgRes.ok) throw new Error(`Failed downloading Runway image (${imgRes.status})`);
  fs.mkdirSync(outDir, { recursive: true });
  const file = `rw-img-${Date.now()}-${crypto.randomBytes(3).toString("hex")}.png`;
  const fullPath = path.join(outDir, file);
  fs.writeFileSync(fullPath, Buffer.from(await imgRes.arrayBuffer()));
  return { file, path: fullPath, url: `/outputs/media/${file}`, model, taskId: created.id };
}

// Runway Talking Avatar Video (/v1/avatar_videos — 1 credit / 3 sec + 1 credit / 50 chars)
export async function generateRunwayAvatarClip({ scriptText, avatarId, apiKey, ratio = "720:1280", outDir }) {
  if (!apiKey) throw new Error("RUNWAY_API_KEY is not configured. Open Settings to add it.");
  if (!avatarId) throw new Error("RUNWAY_AVATAR_ID is required. Create an avatar in Runway Dev and paste its ID in Settings.");

  const res = await fetch("https://api.dev.runwayml.com/v1/avatar_videos", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "X-Runway-Version": "2024-11-06",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      avatar: { type: "custom", avatarId },
      speech: { type: "text", text: String(scriptText || "").slice(0, 1000) },
      ratio,
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    throw new Error(`Runway avatar_videos error (${res.status}): ${txt.slice(0, 260)}`);
  }
  const created = await res.json();
  const done = await pollRunwayTask(created.id, apiKey, 180000);
  const outUrl = done?.output?.[0];
  if (!outUrl) throw new Error("Runway avatar returned no video URL");

  const vidRes = await fetch(outUrl, { signal: AbortSignal.timeout(45000) });
  if (!vidRes.ok) throw new Error(`Failed downloading Runway avatar clip (${vidRes.status})`);
  fs.mkdirSync(outDir, { recursive: true });
  const file = `rw-av-${Date.now()}-${crypto.randomBytes(3).toString("hex")}.mp4`;
  const fullPath = path.join(outDir, file);
  fs.writeFileSync(fullPath, Buffer.from(await vidRes.arrayBuffer()));
  return { file, path: fullPath, url: `/outputs/media/${file}`, taskId: created.id };
}
