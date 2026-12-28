const $ = (id) => document.getElementById(id);

const STEP_LABELS = {
  analyze: "Self-analyzing previous render",
  script: "Writing script & scenes",
  media: "Matching free photos",
  voice: "Generating voiceover",
  audio: "Mixing music & sound",
  render: "Rendering 1080×1920 MP4",
};

let activeStyle = "auto";
let activeVoice = "mona_male";
let lastJobState = null;
let pollTimer = null;
let clockTimer = null;
let currentStartedAt = 0;

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function showView(name) {
  document.querySelectorAll(".nav__btn").forEach((b) => b.classList.toggle("is-active", b.dataset.view === name));
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("is-active", v.id === `view-${name}`));
  if (name === "history") loadHistory();
}

function setStyle(style) {
  activeStyle = style;
  document.querySelectorAll(".chip").forEach((c) => c.classList.toggle("is-active", c.dataset.style === style));
}

function setVoice(voiceId) {
  activeVoice = voiceId === "train_female" ? "train_female" : "mona_male";
  document.querySelectorAll(".vbtn").forEach((b) => b.classList.toggle("is-active", b.dataset.voice === activeVoice));
}

function renderSteps(steps = []) {
  const ol = $("jobSteps");
  ol.innerHTML = "";
  steps.forEach((s) => {
    const li = document.createElement("li");
    li.className = `step is-${s.state}`;
    const label = STEP_LABELS[s.key] || s.key;
    const right = s.state === "done" ? "Done" : s.state === "active" ? "Working…" : s.state === "error" ? "Failed" : "";
    li.innerHTML = `<span class="step__left"><span class="step__dot"></span><span>${label}</span></span><span>${right}</span>`;
    ol.appendChild(li);
  });
}

function stopTimers() {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  if (clockTimer) { clearInterval(clockTimer); clockTimer = null; }
}

async function pollJob(jobId) {
  try {
    const r = await fetch(`/api/jobs/${encodeURIComponent(jobId)}`);
    if (!r.ok) return;
    const job = await r.json();
    $("jobBar").style.width = `${job.progress || 5}%`;
    $("jobDetailLabel").textContent = job.detail || "Working…";
    renderSteps(job.steps || []);

    if (job.status === "done" && job.result) {
      stopTimers();
      $("jobTimer").textContent = fmtTime(job.elapsedSec);
      $("generateBtn").disabled = false;
      $("generateBtn").textContent = "Generate";
      $("jobCard").hidden = true;

      const res = job.result;
      lastJobState = {
        jobId: job.id,
        file: res.file,
        prompt: job.prompt,
        style: job.style,
        length: job.length,
        voiceId: job.voiceId || activeVoice,
      };
      const vid = $("resultVideo");
      vid.src = res.url;
      vid.load();
      $("resultTitle").textContent = job.prompt + (res.enhanced ? " (Enhanced)" : "");
      const mb = ((res.size || 0) / 1048576).toFixed(1);
      const voiceTag = (job.voiceId || activeVoice) === "train_female" ? "Female" : "Male";
      $("resultMeta").textContent = `${Number(res.duration || 0).toFixed(1)}s · ${mb} MB · ${voiceTag} · ${job.elapsedSec}s · ₹0`;
      $("resultDownload").href = res.url;
      $("resultDownload").setAttribute("download", res.file || "reel.mp4");
      $("enhanceBtn").disabled = false;

      const box = $("analysisBox");
      if (res.analysis) {
        const { source, beforeStats: b = {}, afterStats: a = {}, improvements = [] } = res.analysis;
        $("analysisSource").textContent = source || "Local QA";
        $("analysisMetrics").textContent =
          `Gaps: ${b.silenceGaps ?? 0} → ${a.silenceGaps ?? 0} · Loudness: ${b.meanDb ?? "?"} → ${a.meanDb ?? "?"} dB · Bitrate: ${b.bitRateMbps ?? "?"} → ${a.bitRateMbps ?? "?"} Mbps`;
        $("analysisList").innerHTML = improvements.map((it) => `<li>${it}</li>`).join("");
        box.hidden = false;
      } else {
        box.hidden = true;
      }

      $("resultCard").hidden = false;
      loadHistory();
    } else if (job.status === "error") {
      stopTimers();
      $("generateBtn").disabled = false;
      $("generateBtn").textContent = "Generate";
      $("enhanceBtn").disabled = false;
      $("jobError").hidden = false;
      $("jobError").textContent = job.error || "Generation failed.";
    }
  } catch {
    // transient poll retry
  }
}

async function handleGenerate(e) {
  e.preventDefault();
  const prompt = $("promptInput").value.trim();
  if (prompt.length < 3) return;
  stopTimers();
  $("resultCard").hidden = true;
  $("jobError").hidden = true;
  $("jobCard").hidden = false;
  $("jobPromptLabel").textContent = prompt;
  $("jobDetailLabel").textContent = "Starting pipeline…";
  $("jobBar").style.width = "6%";
  $("generateBtn").disabled = true;
  $("generateBtn").textContent = "Generating…";

  currentStartedAt = Date.now();
  $("jobTimer").textContent = "00:00";
  clockTimer = setInterval(() => {
    $("jobTimer").textContent = fmtTime((Date.now() - currentStartedAt) / 1000);
  }, 500);

  try {
    const r = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        style: activeStyle,
        length: Number($("lengthSelect").value) || 30,
        voiceId: activeVoice,
      }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "Could not start job");
    renderSteps(d.job.steps);
    pollTimer = setInterval(() => pollJob(d.jobId), 800);
  } catch (err) {
    stopTimers();
    $("generateBtn").disabled = false;
    $("generateBtn").textContent = "Generate";
    $("jobError").hidden = false;
    $("jobError").textContent = err.message;
  }
}

async function handleEnhance() {
  if (!lastJobState) return;
  stopTimers();
  $("resultCard").hidden = true;
  $("jobError").hidden = true;
  $("jobCard").hidden = false;
  $("jobPromptLabel").textContent = `Enhancing: ${lastJobState.prompt}`;
  $("jobDetailLabel").textContent = "Running self-analysis on previous render…";
  $("jobBar").style.width = "6%";
  $("generateBtn").disabled = true;
  $("generateBtn").textContent = "Enhancing…";
  $("enhanceBtn").disabled = true;

  currentStartedAt = Date.now();
  $("jobTimer").textContent = "00:00";
  clockTimer = setInterval(() => {
    $("jobTimer").textContent = fmtTime((Date.now() - currentStartedAt) / 1000);
  }, 500);

  try {
    const r = await fetch("/api/enhance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...lastJobState, voiceId: activeVoice }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "Could not start enhancement");
    renderSteps(d.job.steps);
    pollTimer = setInterval(() => pollJob(d.jobId), 800);
  } catch (err) {
    stopTimers();
    $("generateBtn").disabled = false;
    $("generateBtn").textContent = "Generate";
    $("enhanceBtn").disabled = false;
    $("jobError").hidden = false;
    $("jobError").textContent = err.message;
  }
}

async function loadSamples() {
  const grid = $("samplesGrid");
  try {
    const r = await fetch("/api/samples");
    const d = await r.json();
    grid.innerHTML = "";
    (d.samples || []).forEach((s) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sample-card";
      btn.innerHTML = `
        <div class="sample-card__thumb">
          <img src="${s.thumb}" alt="${s.title}" loading="lazy" />
          <span class="sample-play" aria-hidden="true">▶</span>
        </div>
        <div class="sample-card__body">
          <div class="sample-card__title">${s.title}</div>
          <div class="sample-card__meta">${s.meta} · ${s.sizeMb} MB</div>
        </div>
      `;
      btn.addEventListener("click", () => openLightbox(s));
      grid.appendChild(btn);
    });
  } catch {
    grid.innerHTML = `<p class="note">No samples found yet.</p>`;
  }
}

function openLightbox(item) {
  $("lbTitle").textContent = item.title;
  $("lbMeta").textContent = `${item.meta || "Saved video"} · ${item.sizeMb ? `${item.sizeMb} MB` : ""}`;
  const v = $("lbVideo");
  v.src = item.url;
  v.load();
  $("lbDownload").href = item.url;
  $("lbDownload").setAttribute("download", item.file);
  $("lbTryBtn").hidden = !item.prompt;
  $("lbTryBtn").onclick = () => {
    $("sampleDialog").close();
    v.pause();
    $("promptInput").value = item.prompt || "";
    setStyle(item.style || "auto");
    if (item.voiceId) setVoice(item.voiceId);
    showView("create");
    $("promptInput").focus();
  };
  $("sampleDialog").showModal();
  v.play().catch(() => {});
}

async function loadHistory() {
  const wrap = $("historyList");
  try {
    const r = await fetch("/api/outputs");
    const d = await r.json();
    const files = d.files || [];
    if (!files.length) {
      wrap.innerHTML = `<div class="history-row"><span>No rendered videos yet.</span></div>`;
      return;
    }
    wrap.innerHTML = "";
    files.forEach((f) => {
      const row = document.createElement("div");
      row.className = "history-row";
      const mb = (f.size / 1048576).toFixed(1);
      row.innerHTML = `
        <div><strong>${f.file}</strong><span>${mb} MB</span></div>
        <div class="history-actions">
          <button type="button" class="sec-btn">Watch</button>
          <a class="sec-btn" style="text-decoration:none" href="${f.url}" download="${f.file}">Download</a>
        </div>
      `;
      row.querySelector("button").addEventListener("click", () =>
        openLightbox({ title: f.file, meta: "Local render", sizeMb: mb, url: f.url, file: f.file })
      );
      wrap.appendChild(row);
    });
  } catch {
    wrap.innerHTML = `<div class="history-row"><span>Could not load history.</span></div>`;
  }
}

async function loadConfig() {
  try {
    const r = await fetch("/api/config");
    const d = await r.json();
    const t = d.tools || {};
    $("sysList").innerHTML = [
      ["FFmpeg", t.ffmpeg],
      ["Kokoro voice", t.kokoroTts],
      ["Cinema engine", t.cinemaEngine],
      ["OpenRouter", d.keys?.OPENROUTER_API_KEY?.configured],
      ["Ollama", d.keys?.OLLAMA_URL?.configured],
    ]
      .map(([lbl, ok]) => `<span class="sys-pill${ok ? " is-ok" : ""}">${lbl}: ${ok ? "ready" : "off"}</span>`)
      .join("");
    if (d.keys?.OLLAMA_URL?.preview) $("ollamaUrl").value = d.keys.OLLAMA_URL.preview;
    if (d.keys?.OLLAMA_MODEL?.preview) $("ollamaModel").value = d.keys.OLLAMA_MODEL.preview;
  } catch {
    // ignore
  }
}

async function testOllama() {
  $("settingsNote").textContent = "Testing…";
  const r = await fetch("/api/ollama/ping", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: $("ollamaUrl").value.trim() }),
  });
  const d = await r.json();
  $("settingsNote").textContent = d.ok
    ? `Connected (${d.models.length ? d.models.join(", ") : "no models"})`
    : "Ollama not running locally.";
}

async function saveSettings() {
  const payload = {
    OLLAMA_URL: $("ollamaUrl").value.trim() || "__CLEAR__",
    OLLAMA_MODEL: $("ollamaModel").value.trim() || "__CLEAR__",
  };
  const keyVal = $("openRouterKey").value.trim();
  if (keyVal) payload.OPENROUTER_API_KEY = keyVal;
  const r = await fetch("/api/settings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const d = await r.json();
  $("settingsNote").textContent = d.ok ? "Saved." : d.error || "Error";
  $("openRouterKey").value = "";
  loadConfig();
}

// Wire events
document.querySelectorAll(".nav__btn").forEach((b) => b.addEventListener("click", () => showView(b.dataset.view)));
$("goHomeBtn").addEventListener("click", () => showView("create"));
document.querySelectorAll(".chip").forEach((c) => c.addEventListener("click", () => setStyle(c.dataset.style)));
document.querySelectorAll(".vbtn").forEach((b) => b.addEventListener("click", () => setVoice(b.dataset.voice)));
document.querySelectorAll(".suggest").forEach((s) =>
  s.addEventListener("click", () => {
    $("promptInput").value = s.dataset.prompt;
    setStyle(s.dataset.style);
    $("promptInput").focus();
  })
);
$("promptForm").addEventListener("submit", handleGenerate);
$("enhanceBtn").addEventListener("click", handleEnhance);
$("makeAnotherBtn").addEventListener("click", () => {
  $("resultCard").hidden = true;
  $("promptInput").value = "";
  $("promptInput").focus();
});
$("lbCloseBtn").addEventListener("click", () => { $("lbVideo").pause(); $("sampleDialog").close(); });
$("sampleDialog").addEventListener("click", (e) => { if (e.target === $("sampleDialog")) { $("lbVideo").pause(); $("sampleDialog").close(); } });
$("refreshHistoryBtn").addEventListener("click", loadHistory);
$("testOllamaBtn").addEventListener("click", testOllama);
$("saveSettingsBtn").addEventListener("click", saveSettings);

loadSamples();
loadConfig();
