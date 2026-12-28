import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import dns from "node:dns/promises";
import net from "node:net";
import http from "node:http";
import https from "node:https";

const UA = "ReelStudioLocal/1.0 (https://localhost; educational reverse-engineering demo)";

// Uses node:http/https with family:4 to avoid dual-stack undici connect timeouts.
function httpGetBuffer(urlString, headers = {}, redirectsLeft = 4, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlString);
    const mod = u.protocol === "https:" ? https : http;
    const req = mod.request(
      u,
      { method: "GET", headers: { "User-Agent": UA, ...headers }, family: 4, timeout: timeoutMs },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirectsLeft > 0) {
          res.resume();
          const next = new URL(res.headers.location, u).href;
          assertSafePublicUrl(next)
            .then(() => httpGetBuffer(next, headers, redirectsLeft - 1, timeoutMs))
            .then(resolve, reject);
          return;
        }
        const chunks = [];
        let total = 0;
        res.on("data", (c) => {
          total += c.length;
          if (total > 25 * 1024 * 1024) {
            req.destroy(new Error("Media file exceeds 25 MB limit"));
            return;
          }
          chunks.push(c);
        });
        res.on("end", () => resolve({ status: res.statusCode || 0, headers: res.headers, body: Buffer.concat(chunks) }));
      },
    );
    req.on("timeout", () => req.destroy(new Error("Request timed out")));
    req.on("error", reject);
    req.end();
  });
}

async function httpGetJson(urlString, headers = {}) {
  await assertSafePublicUrl(urlString);
  const { status, body } = await httpGetBuffer(urlString, headers, 3, 12000);
  if (status < 200 || status >= 300) throw new Error(`HTTP ${status} from ${new URL(urlString).hostname}`);
  return JSON.parse(body.toString("utf-8"));
}

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const low = ip.toLowerCase();
    return low === "::1" || low.startsWith("fc") || low.startsWith("fd") || low.startsWith("fe80:");
  }
  return true;
}

export async function assertSafePublicUrl(urlString) {
  const u = new URL(urlString);
  if (u.protocol !== "https:" && u.protocol !== "http:") {
    throw new Error("Only http/https URLs are allowed");
  }
  const host = u.hostname;
  if (host === "localhost" || host.endsWith(".local")) {
    throw new Error("Local addresses are blocked");
  }
  const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) {
    throw new Error("Private or internal IP addresses are blocked");
  }
  return u;
}

export async function searchWikimedia(query, limit = 8) {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    generator: "search",
    gsrnamespace: "6",
    gsrlimit: String(limit),
    gsrsearch: `${query} filetype:bitmap`,
    prop: "imageinfo",
    iiprop: "url|size|mime|extmetadata",
    iiurlwidth: "1080",
  });
  const data = await httpGetJson(`https://commons.wikimedia.org/w/api.php?${params}`);
  const pages = Object.values(data?.query?.pages || {});
  return pages
    .map((p) => {
      const info = p.imageinfo?.[0];
      if (!info || !info.mime?.startsWith("image/")) return null;
      if (info.mime === "image/svg+xml" || info.mime === "image/gif") return null;
      const meta = info.extmetadata || {};
      const artistRaw = (meta.Artist?.value || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      const artist = /unknown author/i.test(artistRaw) ? "" : artistRaw.slice(0, 48);
      const license = (meta.LicenseShortName?.value || "CC").trim().slice(0, 24);
      return {
        id: `wiki-${p.pageid}`,
        source: "Wikimedia",
        title: (p.title || "").replace(/^File:/, "").replace(/\.[a-z0-9]+$/i, ""),
        url: info.thumburl || info.url,
        thumbUrl: info.thumburl || info.url,
        width: info.thumbwidth || info.width,
        height: info.thumbheight || info.height,
        credit: artist ? `${artist} / Wikimedia (${license})` : `Wikimedia (${license})`,
      };
    })
    .filter(Boolean);
}

export async function searchPexels(query, apiKey, limit = 8) {
  const params = new URLSearchParams({ query, per_page: String(limit) });
  const data = await httpGetJson(`https://api.pexels.com/v1/search?${params}`, { Authorization: apiKey });
  return (data.photos || []).map((p) => ({
    id: `pexels-${p.id}`,
    source: "Pexels",
    title: p.alt || query,
    url: p.src.large2x || p.src.large,
    thumbUrl: p.src.medium,
    width: p.width,
    height: p.height,
    credit: `${p.photographer || "Creator"} / Pexels`,
  }));
}

export async function searchPixabay(query, apiKey, limit = 8) {
  const params = new URLSearchParams({ key: apiKey, q: query, image_type: "photo", per_page: String(limit), safesearch: "true" });
  const data = await httpGetJson(`https://pixabay.com/api/?${params}`);
  return (data.hits || []).map((p) => ({
    id: `pixabay-${p.id}`,
    source: "Pixabay",
    title: p.tags || query,
    url: p.largeImageURL || p.webformatURL,
    thumbUrl: p.webformatURL,
    width: p.imageWidth,
    height: p.imageHeight,
    credit: `${p.user || "Creator"} / Pixabay`,
  }));
}

export async function searchOpenverse(query, limit = 8) {
  const params = new URLSearchParams({
    q: query,
    page_size: String(limit),
    mature: "false",
  });
  const data = await httpGetJson(`https://api.openverse.org/v1/images/?${params}`);
  return (data.results || [])
    .filter((p) => p && p.url && !/\.(svg|gif|tif|tiff)(\?|$)/i.test(p.url))
    .map((p) => {
      const creator = String(p.creator || "Creator").trim().slice(0, 42);
      const lic = String(p.license || "cc").toUpperCase();
      return {
        id: `ov-${p.id}`,
        source: "Openverse",
        title: String(p.title || query).slice(0, 80),
        url: p.url,
        thumbUrl: p.thumbnail || p.url,
        width: p.width || 1000,
        height: p.height || 1000,
        credit: `${creator} / Openverse (${lic})`,
      };
    });
}

const searchCache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;

export async function searchNasa(query, limit = 8) {
  const params = new URLSearchParams({ media_type: "image", q: query });
  const data = await httpGetJson(`https://images-api.nasa.gov/search?${params}`);
  const items = data?.collection?.items || [];
  const out = [];
  for (const it of items) {
    const info = (it.data || [])[0] || {};
    const links = it.links || [];
    const href = links.find((l) => l.render === "image" && l.href)?.href || "";
    if (!href || /\.(tif|tiff|svg|gif)(\?|$)/i.test(href) || href.includes("~thumb")) continue;
    out.push({
      id: `nasa-${info.nasa_id || out.length}`,
      source: "NASA",
      title: String(info.title || query).slice(0, 80),
      url: href,
      thumbUrl: href,
      width: 1200,
      height: 900,
      credit: `NASA (${info.nasa_id || "Public Domain"})`,
    });
    if (out.length >= limit) break;
  }
  return out;
}

export async function searchWellcome(query, limit = 8) {
  const params = new URLSearchParams({ query, pageSize: String(Math.min(12, limit)) });
  const data = await httpGetJson(`https://api.wellcomecollection.org/catalogue/v2/images?${params}`);
  const results = data?.results || [];
  const out = [];
  for (const r of results) {
    const loc = (r.locations || []).find((l) => l.url && l.url.includes("/info.json")) || r.thumbnail;
    if (!loc?.url || !loc.url.includes("/info.json")) continue;
    const base = loc.url.replace(/\/info\.json$/, "");
    const credit = String(loc.credit || "Wellcome Collection").trim().slice(0, 42);
    const lic = String(loc.license?.id || "cc").toUpperCase();
    out.push({
      id: `wellcome-${r.source?.id || out.length}`,
      source: "Wellcome",
      title: String(r.source?.title || query).slice(0, 80),
      url: `${base}/full/1080,/0/default.jpg`,
      thumbUrl: `${base}/full/400,/0/default.jpg`,
      width: 1080,
      height: Math.round(1080 / (r.aspectRatio || 1.33)),
      credit: `${credit} / Wellcome (${lic})`,
    });
    if (out.length >= limit) break;
  }
  return out;
}

export async function searchStockMedia(query, { source = "auto", pexelsKey = "", pixabayKey = "", limit = 10 } = {}) {
  const q = (query || "").trim();
  if (!q) return [];
  const cacheKey = `${source}:${Boolean(pexelsKey)}:${Boolean(pixabayKey)}:${q.toLowerCase()}`;
  const hit = searchCache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.items;

  let items = [];
  if (source === "nasa") items = await searchNasa(q, limit);
  else if (source === "wellcome") items = await searchWellcome(q, limit);
  else if (source === "openverse") items = await searchOpenverse(q, limit);
  else if (source === "pexels" && pexelsKey) items = await searchPexels(q, pexelsKey, limit);
  else if (source === "pixabay" && pixabayKey) items = await searchPixabay(q, pixabayKey, limit);
  else if (source === "wikimedia") items = await searchWikimedia(q, limit);
  else {
    const tasks = [
      searchNasa(q, 4),
      searchWellcome(q, 4),
      searchOpenverse(q, 5),
      searchWikimedia(q, 4),
    ];
    if (pexelsKey) tasks.unshift(searchPexels(q, pexelsKey, 4));
    if (pixabayKey) tasks.unshift(searchPixabay(q, pixabayKey, 4));
    const settled = await Promise.allSettled(tasks);
    const seen = new Set();
    for (const s of settled) {
      if (s.status !== "fulfilled") continue;
      for (const it of s.value) {
        if (!it?.url || seen.has(it.url)) continue;
        seen.add(it.url);
        items.push(it);
      }
    }
    items = items.slice(0, 14);
  }
  if (items.length) searchCache.set(cacheKey, { at: Date.now(), items });
  return items;
}

export async function downloadToCache(urlString, cacheDir, localOutputsDir) {
  fs.mkdirSync(cacheDir, { recursive: true });
  // Allow locally cached outputs served by this server (/outputs/...)
  if (urlString.startsWith("/outputs/")) {
    const rel = urlString.slice("/outputs/".length);
    const resolved = path.resolve(localOutputsDir, rel);
    if (!resolved.startsWith(path.resolve(localOutputsDir) + path.sep) || !fs.existsSync(resolved)) {
      throw new Error("Referenced local media file not found");
    }
    return resolved;
  }

  await assertSafePublicUrl(urlString);
  const hash = crypto.createHash("sha256").update(urlString).digest("hex").slice(0, 20);
  for (const ext of [".jpg", ".jpeg", ".png", ".webp", ".mp4"]) {
    const hit = path.join(cacheDir, hash + ext);
    if (fs.existsSync(hit) && fs.statSync(hit).size > 512) return hit;
  }

  const res = await httpGetBuffer(urlString, {}, 4, 20000);
  if (res.status < 200 || res.status >= 300) throw new Error(`Failed to fetch media (${res.status})`);
  const ct = String(res.headers["content-type"] || "").toLowerCase();
  const ext = ct.includes("png") ? ".png" : ct.includes("webp") ? ".webp" : ct.includes("mp4") ? ".mp4" : ".jpg";
  const out = path.join(cacheDir, hash + ext);
  fs.writeFileSync(out, res.body);
  return out;
}
