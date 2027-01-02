try {
  process.loadEnvFile();
} catch {
  // Ignored if .env is missing or already loaded
}

import express from "express";
import cors from "cors";
import fetch from "node-fetch";
import { Buffer } from "buffer";
import axios from "axios";
import https from "https";
import { createHash } from "crypto";
import path from "path";
import { fileURLToPath } from "url";
import dns from "dns";
import * as cheerio from "cheerio";
import { scrapeRule34VideoList, scrapeRule34VideoDetail } from "./_lib/scraperRule34Video.js";
import { scrapePorn3dxList, scrapePorn3dxDetail } from "./_lib/scraperPorn3dx.js";
import { scrapeFapelloList, scrapeFapelloModel } from "./_lib/scraperFapello.js";
import { filterBlockedItems, filterBlockedTags } from "./_lib/contentFilter.js";
import {
  scrapeOngoingAnime,
  scrapeCompletedAnime,
  searchAnime,
  scrapeAnimeDetail,
  scrapeEpisodeStreaming,
  fetchStreamUrl
} from "./_lib/scraperOtakudesu.js";
import {
  getOngoingFromDb, saveOngoingToDb,
  getCompletedFromDb, saveCompletedToDb,
  getDetailFromDb, saveDetailToDb,
  getEpisodeFromDb, saveEpisodeToDb,
  searchAnimeFromDb,
  getLastSyncLog,
  saveResolvedMirror,
  setupIndexes,
} from "./_lib/animeDb.js";
import { runSync } from "./_lib/syncOtakudesu.js";
import { buildZenRowsUrl } from "./_lib/env.js";

// Setup MongoDB indexes on startup
setupIndexes().catch(e => console.warn('[AnimeDb] setupIndexes error:', e.message));


try {
  dns.setServers(["1.1.1.1", "8.8.8.8", "1.0.0.1", "8.8.4.4"]);
  console.log("[Backend DNS] Custom DNS resolvers (DoH) enabled to bypass ISP blocking.");
} catch (e) {
  console.warn("[Backend DNS] Could not set custom DNS:", e.message);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: "2mb" }));
const PORT = process.env.PORT || 3001;

// Bypass SSL verification to handle ISP (Indosat) blocking/hijacking
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

const sslAgent = new https.Agent({
  rejectUnauthorized: false,
});

app.use(cors());

import nhentaiRouter from "./_lib/nhentai.js";
app.use("/api/nhentai", nhentaiRouter);

// ==========================================
// HENTAIPLAY ROUTES
// ==========================================
app.get("/api/hentaiplay/list", async (req, res) => {
  try {
    const { page = 1, search = '', category = '', tag = '' } = req.query;
    const { scrapeHentaiPlayList } = await import('./_lib/scraperHentaiPlay.js');
    const data = await scrapeHentaiPlayList(parseInt(page), search, category || tag);
    res.json(data);
  } catch (err) {
    console.error('[HentaiPlay] List Error:', err.message);
    res.status(500).json({ error: 'Gagal mengambil daftar video HentaiPlay', details: err.message });
  }
});

app.get(/^\/api\/hentaiplay\/video\/(.*)$/, async (req, res) => {
  try {
    const slug = req.params[0];
    const { scrapeHentaiPlayVideo } = await import('./_lib/scraperHentaiPlay.js');
    const data = await scrapeHentaiPlayVideo(slug);
    res.json(data);
  } catch (err) {
    console.error('[HentaiPlay] Video Error:', err.message);
    res.status(500).json({ error: 'Gagal mengambil detail video HentaiPlay', details: err.message });
  }
});

// HentaiPlay Video Streaming Proxy with HTTP Range (Seek) support
app.get("/api/hentaiplay/stream", async (req, res) => {
  let { url } = req.query;
  if (!url) return res.status(400).send("Missing url");

  try {
    if (url.includes("hentaiplanet.info")) {
      url = url.replace(/^https:\/\//i, "http://");
    }

    const { fetchWithDoH } = await import("./_lib/dohAgent.js");

    const reqHeaders = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      "Referer": "https://hentaiplay.net/",
    };
    if (req.headers.range) {
      reqHeaders["Range"] = req.headers.range;
    }

    const upstream = await fetchWithDoH(url, { headers: reqHeaders });

    res.status(upstream.status);
    for (const [key, value] of upstream.headers.entries()) {
      if (["content-type", "content-length", "content-range", "accept-ranges"].includes(key.toLowerCase())) {
        res.setHeader(key, value);
      }
    }
    res.setHeader("Access-Control-Allow-Origin", "*");

    upstream.body.pipe(res);
  } catch (err) {
    console.error("[HentaiPlay Stream Error]", err.message);
    res.status(500).send("Gagal streaming video");
  }
});

// --- CONSTANTS ---
const HANIME_API = "https://hanime.tv/api/v8";
const HANIME_SEARCH_API = "https://search.htv-services.com";
const CAVPORN_BASE = "https://cav107.com";
const ORENO3D_BASE = "https://oreno3d.com";
const IWARA_API_BASE = "https://api.iwara.tv";
const IWARA_WEB_BASE = "https://www.iwara.tv";

// Helper for Hanime rapi/v7 headers
const getHanimeV7Headers = () => {
  const time = Math.floor(Date.now() / 1000);
  const signature = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return {
    "X-Signature": signature,
    "X-Time": time.toString(),
    "X-Signature-Version": "web2",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept": "application/json",
    "Origin": "https://hanime.tv",
    "Referer": "https://hanime.tv/"
  };
};

// Proxy endpoint for creators
app.get("/api/creators", async (req, res) => {
  try {
    console.log("Fetching creators from Pawchive API...");

    const response = await fetch("https://pawchive.st/api/v1/creators", {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "application/json",
        Referer: "https://pawchive.st/",
      },
    });

    if (!response.ok) {
      throw new Error(
        `API responded with ${response.status}: ${response.statusText}`,
      );
    }

    const data = await response.json();
    console.log(`Successfully fetched ${data.length} creators.`);

    res.json(data);
  } catch (error) {
    console.error("Proxy Error:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// Proxy endpoint for specific creator's posts
app.get("/api/posts/:service/:id", async (req, res) => {
  const { service, id } = req.params;
  try {
    console.log(`Fetching posts for ${service}/${id}...`);

    const response = await fetch(
      `https://pawchive.st/api/v1/${service}/user/${id}/posts`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          Accept: "application/json",
          Referer: "https://pawchive.st/",
        },
      },
    );

    if (!response.ok) {
      throw new Error(
        `API responded with ${response.status}: ${response.statusText}`,
      );
    }

    const data = await response.json();
    console.log(`Successfully fetched ${data.length} posts.`);
    res.json(data);
  } catch (error) {
    console.error("Proxy Error (Posts):", error.message);
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// PAWCHIVE MEDIA PROXY
// Directly proxy images/videos from img.pawchive.st
// with correct Referer header to bypass hotlink protection
// ==========================================
app.get("/api/media/pawchive", async (req, res) => {
  const { path: mediaPath, type } = req.query;
  if (!mediaPath) return res.status(400).send("Missing path");

  // Only allow paths that look like Pawchive hash paths (e.g. /ab/cd/abcd1234....jpg)
  if (!/^\/[a-f0-9]{2}\/[a-f0-9]{2}\/[a-f0-9]+\.[a-z0-9]+$/i.test(mediaPath)) {
    return res.status(400).send("Invalid path format");
  }

  const isVid = /\.(mp4|webm|m4v|mov|avi|mkv)$/i.test(mediaPath);
  let targetUrl = isVid
    ? `https://file.pawchive.st/data${mediaPath}`
    : `https://img.pawchive.st/thumbnail/data${mediaPath}`;
  
  console.log(`[Pawchive Media] Proxying (${isVid ? 'video' : 'image'}): ${targetUrl}`);

  try {
    const headers = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Referer": "https://pawchive.st/",
      "Origin": "https://pawchive.st",
      "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
    };

    if (req.headers.range) {
      headers["Range"] = req.headers.range;
    }

    let response = await fetch(targetUrl, {
      headers,
      agent: sslAgent,
    });

    // If image thumbnail 404s, fallback to file.pawchive.st
    if (!response.ok && !isVid) {
      const fallbackUrl = `https://file.pawchive.st/data${mediaPath}`;
      console.log(`[Pawchive Media] Upstream 404, falling back to: ${fallbackUrl}`);
      response = await fetch(fallbackUrl, { headers, agent: sslAgent });
    }

    if (!response.ok) {
      console.warn(`[Pawchive Media] Failed ${response.status} for ${mediaPath}`);
      return res.status(response.status).send(`Upstream error: ${response.status}`);
    }

    // Forward relevant headers
    const contentType = response.headers.get("content-type");
    const contentLength = response.headers.get("content-length");
    const contentRange = response.headers.get("content-range");
    const acceptRanges = response.headers.get("accept-ranges");

    if (contentType) res.setHeader("Content-Type", contentType);
    if (contentLength) res.setHeader("Content-Length", contentLength);
    if (contentRange) res.setHeader("Content-Range", contentRange);
    if (acceptRanges) res.setHeader("Accept-Ranges", acceptRanges);
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.setHeader("Access-Control-Allow-Origin", "*");

    if (response.status === 206) res.status(206);

    response.body.pipe(res);
  } catch (error) {
    console.error("[Pawchive Media] Error:", error.message);
    res.status(500).send(`Proxy error: ${error.message}`);
  }
});


// --- PornavHD SCRAPER Integration ---
const PornavHD_BASE_URL = "https://pornavhd.com"; // Changed from pornavhd.com to .si mirror
const UAS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/124.0.6367.88 Mobile/15E148 Safari/604.1",
];
const getRandomUA = () => UAS[Math.floor(Math.random() * UAS.length)];

// Helper headers
const getNekoHeaders = (referer = PornavHD_BASE_URL) => ({
  "User-Agent": getRandomUA(),
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
  "Accept-Language": "en-US,en;q=0.9",
  "Accept-Encoding": "gzip, deflate, br",
  Connection: "keep-alive",
  "Upgrade-Insecure-Requests": "1",
  "Sec-Fetch-Dest": "document",
  "Sec-Fetch-Mode": "navigate",
  "Sec-Fetch-Site": "none",
  "Sec-Fetch-User": "?1",
  Referer: referer,
});

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Timeout wrapper for node-fetch
const fetchWithTimeout = (url, options, timeout = 20000) => {
  return Promise.race([
    fetch(url, { ...options, agent: sslAgent }),
    new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), timeout))
  ]);
};

// Helper: Try to fetch from multiple sources (Shared)
const fetchWithFallback = async (
  targetUrl,
  customHeaders = {},
  skipDirect = false,
) => {
  let lastError;

  const defaultHeaders = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    ...customHeaders,
  };

  // 1. Direct Fetch
  if (!skipDirect) {
    try {
      console.log(`[Proxy] Direct: ${targetUrl}`);
      const res = await fetchWithTimeout(targetUrl, { headers: defaultHeaders });

      // Check for ISP Block / Soft Block
      const text = await res.text();
      if (
        res.ok &&
        !text.includes("Internet Positif") &&
        !text.includes("mercysub")
      ) {
        return text;
      }

      console.warn(`[Proxy] Direct failed: ${res.status} or Blocked`);
      lastError = `Direct: ${res.status} or Blocked`;
    } catch (e) {
      console.warn(`[Proxy] Direct error: ${e.message}`);
      lastError = e.message;
    }
    await delay(1000); // Wait 1s before proxy to be polite
  } else {
    console.log(`[Proxy] Skipping Direct Fetch for ${targetUrl}`);
  }

  // 2. CorsProxy.io
  try {
    console.log(`[Proxy] CorsProxy: ${targetUrl}`);
    const proxyUrl = `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`;
    const res = await fetchWithTimeout(proxyUrl, { headers: defaultHeaders });
    if (res.ok) return await res.text();
    lastError = `CorsProxy: ${res.status}`;
  } catch (e) {
    lastError = e.message;
  }

  await delay(500);

  // 3. CodeTabs (New Fallback)
  try {
    console.log(`[Proxy] CodeTabs: ${targetUrl}`);
    const proxyUrl = `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(targetUrl)}`;
    const res = await fetchWithTimeout(proxyUrl, { headers: defaultHeaders });
    if (res.ok) return await res.text();
    lastError = `CodeTabs: ${res.status}`;
  } catch (e) {
    lastError = e.message;
  }

  await delay(500);

  // 4. AllOrigins (Returns RAW content)
  try {
    console.log(`[Proxy] AllOrigins: ${targetUrl}`);
    const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`;
    const res = await fetchWithTimeout(proxyUrl, { headers: defaultHeaders });
    if (res.ok) return await res.text();
    lastError = `AllOrigins: ${res.status}`;
  } catch (e) {
    lastError = e.message;
  }

  // 5. Ultimate Fallback: Puppeteer Stealth
  try {
    console.log(`[Proxy] Stealth Fallback triggered for: ${targetUrl}`);
    const { fetchWithStealth } = await import("./_lib/scraper.js");
    const text = await fetchWithStealth(targetUrl);
    if (text) return text;
    lastError = `Stealth Fallback returned empty`;
  } catch (e) {
    lastError = `Stealth Fallback Error: ${e.message}`;
  }

  throw new Error(`All proxies failed. Last error: ${lastError}`);
};

// ==========================================
// IMAGE PROXY (Bypass ISP Blocks)
// ==========================================
// ==========================================
app.get("/api/proxy/image", async (req, res) => {
  const { url, referer } = req.query;
  if (!url) return res.status(400).send("Missing URL");

  // Detection list for block pages
  const isBlockPage = (text) => {
    const lower = text.toLowerCase();
    return lower.includes("internet positif") || 
           lower.includes("akses diblokir") || 
           lower.includes("menkominfo") ||
           lower.includes("kemkominfo");
  };

  const tryFetch = async (targetUrl, useHeaders = true) => {
    try {
      const headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      };
      if (useHeaders && referer) headers["Referer"] = referer;
      
      const response = await fetchWithTimeout(targetUrl, { headers }, 8000);
      if (!response.ok) return null;
      
      const contentType = response.headers.get("content-type") || "";
      if (contentType.includes("text/html")) {
        // Double check if it's a block page
        const text = await response.text();
        if (isBlockPage(text)) return null;
        // If it's HTML but not a block page, we still can't use it as an image
        return null;
      }
      return response;
    } catch (e) {
      return null;
    }
  };

  try {
    let response;

    // Strategy 1: Google Image Proxy (Very hard to block)
    const googleProxy = `https://images1-focus-opensocial.googleusercontent.com/gadgets/proxy?container=focus&refresh=2592000&url=${encodeURIComponent(url)}`;
    console.log(`[Image Proxy] Trying Google: ${url.substring(0, 40)}...`);
    response = await tryFetch(googleProxy, false);

    // Strategy 2: WordPress/Jetpack i0.wp.com (Hard to block)
    if (!response) {
      const wpProxy = `https://i0.wp.com/${url.replace(/^https?:\/\//, "")}`;
      console.log(`[Image Proxy] Trying Jetpack: ${url.substring(0, 40)}...`);
      response = await tryFetch(wpProxy, false);
    }

    // Strategy 3: wsrv.nl (Excellent but sometimes blocked)
    if (!response) {
      const wsrvProxy = `https://wsrv.nl/?url=${encodeURIComponent(url)}`;
      console.log(`[Image Proxy] Trying wsrv: ${url.substring(0, 40)}...`);
      response = await tryFetch(wsrvProxy, false);
    }

    // Strategy 4: Direct with SSL Bypass (Current NODE_TLS_REJECT_UNAUTHORIZED="0")
    if (!response) {
      console.log(`[Image Proxy] Trying Direct: ${url.substring(0, 40)}...`);
      response = await tryFetch(url, true);
    }

    // Strategy 5: CorsProxy.io
    if (!response) {
      const corsProxy = `https://corsproxy.io/?${encodeURIComponent(url)}`;
      console.log(`[Image Proxy] Trying CorsProxy: ${url.substring(0, 40)}...`);
      response = await tryFetch(corsProxy, true);
    }

    if (!response) {
      throw new Error("All image proxies failed or returned block pages");
    }

    const contentType = response.headers.get("content-type");
    if (contentType) res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=86400");
    response.body.pipe(res);

  } catch (error) {
    console.error("[Image Proxy Error]", error.message);
    res.status(500).send(`Error: ${error.message}`);
  }
});

// Helper to unpack P.A.C.K.E.R code
const unpack = (p, a, c, k, e, d) => {
  while (c--)
    if (k[c])
      p = p.replace(new RegExp("\\b" + c.toString(a) + "\\b", "g"), k[c]);
  return p;
};

// ==========================================
// COSSORA IFRAME PROXY
// ==========================================
// ==========================================
// COSSORA IFRAME PROXY
// ==========================================
app.get("/api/proxy/cossora", async (req, res) => {
  const { url } = req.query;
  if (!url) return res.status(400).send("Missing URL");

  try {
    const headers = {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      Referer: "https://nekopoi.care/",
    };

    // Force Proxy (skipDirect = true) to bypass ISP blocks
    let html = await fetchWithFallback(url, headers, true);

    // We can't easily get Content-Type from fetchWithFallback (it returns text),
    // but we know we're mostly serving HTML players.
    res.setHeader("Content-Type", "text/html");

    // Helper to generate player HTML
    const sendPlayer = (videoUrl) => {
      const proxyUrl = `/api/proxy?url=${encodeURIComponent(videoUrl)}&referer=${encodeURIComponent("https://vidnest.io/")}`; // Default referer to vidnest/streampoi base

      const playerHtml = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <style>body{margin:0;background:black;height:100vh;display:flex;align-items:center;justify-content:center;overflow:hidden;} video{width:100%;height:100%;object-fit:contain;}</style>
                <script src="https://cdn.jsdelivr.net/npm/hls.js@latest"></script>
            </head>
            <body>
                <video id="video" controls autoplay playsinline></video>
                <script>
                    var video = document.getElementById('video');
                    var videoSrc = "${proxyUrl}";
                    
                    if (Hls.isSupported()) {
                        var hls = new Hls();
                        hls.loadSource(videoSrc);
                        hls.attachMedia(video);
                        hls.on(Hls.Events.MANIFEST_PARSED, function() {
                            video.play().catch(e => console.log("Autoplay blocked", e));
                        });
                        hls.on(Hls.Events.ERROR, function(event, data) {
                             if (data.fatal) {
                                switch (data.type) {
                                case Hls.ErrorTypes.NETWORK_ERROR:
                                    console.log("fatal network error encountered, try to recover");
                                    hls.startLoad();
                                    break;
                                case Hls.ErrorTypes.MEDIA_ERROR:
                                    console.log("fatal media error encountered, try to recover");
                                    hls.recoverMediaError();
                                    break;
                                default:
                                    hls.destroy();
                                    break;
                                }
                            }
                        });
                    }
                    else if (video.canPlayType('application/vnd.apple.mpegurl')) {
                        video.src = videoSrc;
                        video.addEventListener('loadedmetadata', function() {
                            video.play().catch(e => console.log("Autoplay blocked", e));
                        });
                    } else {
                        // Direct MP4 fallback
                         video.src = videoSrc;
                         video.play().catch(e => console.log("Autoplay blocked", e));
                    }
                </script>
            </body>
            </html>
        `;
      return res.send(playerHtml);
    };

    // 1. Try P.A.C.K.E.R (Streampoi)
    if (html && html.includes("eval(function(p,a,c,k,e,d)")) {
      try {
        const parts = html.split("eval(function(p,a,c,k,e,d)");
        if (parts.length > 1) {
          let packedBlock = parts[1];
          // ... (Same packed unpacking logic as before, simplified by using regex on the block)
          // Actually, reusing the robust extraction logic from detail scraper is better
          const packedMatch =
            /eval\(function\(p,a,c,k,e,d\)[\s\S]*?\.split\('\|'\)\)\)/.exec(
              html,
            );
          if (packedMatch) {
            const unpacked = unpack(packedMatch[0]);

            // Find file: or src:
            const fileMatch =
              /file\s*:\s*["']([^"']+)["']/.exec(unpacked) ||
              /src\s*:\s*["']([^"']+)["']/.exec(unpacked);

            if (fileMatch && fileMatch[1]) {
              return sendPlayer(fileMatch[1]);
            }
          }
        }
      } catch (e) {
        console.warn("Packer unpack error:", e.message);
      }
    }

    // 2. Normal Regex (Vidnest/Cossora) - Robust patterns
    let fileMatch = /file\s*:\s*["']([^"']+)["']/.exec(html);
    if (!fileMatch) fileMatch = /src\s*:\s*["']([^"']+)["']/.exec(html);
    if (!fileMatch) fileMatch = /["']([^"']+\.mp4[^"']*)["']/.exec(html);
    if (!fileMatch) fileMatch = /["']([^"']+\.m3u8[^"']*)["']/.exec(html);

    if (fileMatch && fileMatch[1]) {
      return sendPlayer(fileMatch[1]);
    }

    // Fallback: Inject no-referrer and hope for the best (or maybe it's a different player source)
    const modifiedHtml = html.replace(
      "<head>",
      '<head><meta name="referrer" content="no-referrer">',
    );
    res.send(modifiedHtml);
  } catch (error) {
    console.error("Cossora Proxy Error:", error.message);
    res.status(500).send("Error fetching video");
  }
});
// ==========================================
// DOUJIN DESU API ROUTES
// ==========================================
app.get("/api/doujin/list", async (req, res) => {
  try {
    const { page = 1, type = "", genre = "", search = "" } = req.query;
    const { scrapeDoujinList } = await import("./_lib/scraperDoujin.js");
    const data = await scrapeDoujinList({ page, type, genre, search });
    res.json(data);
  } catch (error) {
    console.error("[Doujin API Error]", error);
    res.status(500).json({ error: error.message });
  }
});

app.get(/^\/api\/doujin\/detail\/(.*)$/, async (req, res) => {
  try {
    const slug = req.params[0];
    const { scrapeDoujinDetail } = await import("./_lib/scraperDoujin.js");
    const data = await scrapeDoujinDetail(slug);
    res.json(data);
  } catch (error) {
    console.error("[Doujin Detail Error]", error);
    res.status(500).json({ error: error.message });
  }
});

app.get(/^\/api\/doujin\/chapter\/(.*)$/, async (req, res) => {
  try {
    const slug = req.params[0];
    const { scrapeDoujinChapter } = await import("./_lib/scraperDoujin.js");
    const data = await scrapeDoujinChapter(slug);
    res.json(data);
  } catch (error) {
    console.error("[Doujin Chapter Error]", error);
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/doujin/image-proxy", async (req, res) => {
  try {
    const { url } = req.query;
    if (!url) return res.status(400).send("URL parameter is required");

    const decodedUrl = decodeURIComponent(url);
    const response = await fetch(decodedUrl, {
      headers: {
        "Referer": "https://doujin.desu.xxx/",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
      }
    });

    if (!response.ok) {
      return res.status(response.status).send(`Failed to fetch image: ${response.statusText}`);
    }

    const contentType = response.headers.get("content-type") || "image/jpeg";
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800");

    const arrayBuffer = await response.arrayBuffer();
    res.send(Buffer.from(arrayBuffer));
  } catch (err) {
    console.error("[Doujin Image Proxy Error]", err.message);
    res.status(500).send("Internal Server Error");
  }
});

// ==========================================
// PORN3DX API ROUTES
// ==========================================
app.get("/api/porn3dx/list", async (req, res) => {
  try {
    const { page = 1, search = "", tag = "" } = req.query;
    const data = await scrapePorn3dxList({ page: parseInt(page), search, tag });
    res.json(data);
  } catch (error) {
    console.error("[Porn3dx API Error]", error);
    const statusCode = error.isMaintenance ? 503 : 500;
    res.status(statusCode).json({ error: error.message, isMaintenance: !!error.isMaintenance });
  }
});

app.get(/^\/api\/porn3dx\/detail\/(.*)$/, async (req, res) => {
  try {
    const slug = req.params[0];
    const data = await scrapePorn3dxDetail(slug);
    res.json(data);
  } catch (error) {
    console.error("[Porn3dx Detail Error]", error);
    const statusCode = error.isMaintenance ? 503 : 500;
    res.status(statusCode).json({ error: error.message, isMaintenance: !!error.isMaintenance });
  }
});

// Porn3dx Video & HLS Streaming Proxy
app.get("/api/porn3dx/stream", async (req, res) => {
  const { url } = req.query;
  if (!url) return res.status(400).send("Missing url");

  try {
    const { fetchWithDoH } = await import("./_lib/dohAgent.js");

    const reqHeaders = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      "Referer": "https://porn3dx.com/",
    };
    if (req.headers.range) {
      reqHeaders["Range"] = req.headers.range;
    }

    const upstream = await fetchWithDoH(url, { headers: reqHeaders });

    const contentType = upstream.headers.get("content-type") || "";
    // If it's an M3U8 playlist, rewrite relative URLs to go through this proxy
    if (url.includes(".m3u8") || contentType.includes("mpegurl")) {
      const text = await upstream.text();
      const baseUrl = url.substring(0, url.lastIndexOf("/") + 1);

      const rewritten = text.replace(/^(?!#)(\S+)/gm, (match) => {
        const full = match.startsWith("http") ? match : baseUrl + match;
        return `/api/porn3dx/stream?url=${encodeURIComponent(full)}`;
      }).replace(/URI="([^"]+)"/g, (match, p1) => {
        const full = p1.startsWith("http") ? p1 : baseUrl + p1;
        return `URI="/api/porn3dx/stream?url=${encodeURIComponent(full)}"`;
      });

      res.setHeader("Content-Type", "application/vnd.apple.mpegurl");
      res.setHeader("Access-Control-Allow-Origin", "*");
      return res.send(rewritten);
    }

    // Binary chunks (.m4s, .ts, .mp4)
    res.status(upstream.status);
    for (const [key, value] of upstream.headers.entries()) {
      if (["content-type", "content-length", "content-range", "accept-ranges"].includes(key.toLowerCase())) {
        res.setHeader(key, value);
      }
    }
    res.setHeader("Access-Control-Allow-Origin", "*");
    upstream.body.pipe(res);
  } catch (err) {
    console.error("[Porn3dx Stream Error]", err.message);
    res.status(500).send("Gagal streaming Porn3dx");
  }
});

// ==========================================
// COOMER.SU API ROUTES (Replacing Fapello)
// ==========================================
app.get("/api/coomer/creators", async (req, res) => {
  try {
    const { service = "", page = 1, limit = 40, search = "" } = req.query;
    const { getCoomerCreators } = await import("./_lib/scraperCoomer.js");
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const data = await getCoomerCreators({ service, offset, limit: parseInt(limit), search });
    res.json(data);
  } catch (err) {
    console.error("[Coomer Creators Error]", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/coomer/posts", async (req, res) => {
  try {
    const { offset = 0 } = req.query;
    const { getCoomerRecentPosts } = await import("./_lib/scraperCoomer.js");
    const data = await getCoomerRecentPosts({ offset: parseInt(offset) });
    res.json(data);
  } catch (err) {
    console.error("[Coomer Posts Error]", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/coomer/creator/:service/:id/posts", async (req, res) => {
  try {
    const { service, id } = req.params;
    const { offset = 0 } = req.query;
    const { getCoomerCreatorPosts } = await import("./_lib/scraperCoomer.js");
    const data = await getCoomerCreatorPosts({ service, creatorId: id, offset: parseInt(offset) });
    res.json(data);
  } catch (err) {
    console.error("[Coomer Creator Posts Error]", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/coomer/creator/:service/:id/profile", async (req, res) => {
  try {
    const { service, id } = req.params;
    const { getCoomerCreatorProfile } = await import("./_lib/scraperCoomer.js");
    const data = await getCoomerCreatorProfile({ service, creatorId: id });
    res.json(data);
  } catch (err) {
    console.error("[Coomer Profile Error]", err.message);
    res.status(500).json({ error: err.message });
  }
});

// Coomer Media & Video Streaming Proxy (supports Range seek for HTML5 video)
app.get("/api/coomer/media", async (req, res) => {
  const { path: mediaPath, icon, service, id, video } = req.query;

  try {
    const { fetchWithDoH } = await import("./_lib/dohAgent.js");
    let targetUrl;
    const ext = (mediaPath || "").split(".").pop()?.toLowerCase();
    const isVideo = video === "1" || ["mp4", "webm", "mov", "m4v", "avi"].includes(ext);

    if (icon && service && id) {
      targetUrl = `https://img.coomer.st/icons/${encodeURIComponent(service)}/${encodeURIComponent(id)}`;
    } else if (mediaPath) {
      targetUrl = isVideo ? `https://coomer.st/data${mediaPath}` : `https://img.coomer.st/thumbnail/data${mediaPath}`;
    } else {
      return res.status(400).send("Missing path or icon parameters");
    }

    const headers = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      "Referer": "https://coomer.st/",
      "Accept": "*/*",
    };
    if (req.headers.range) {
      headers["Range"] = req.headers.range;
    }

    let upstream = await fetchWithDoH(targetUrl, {
      headers,
      timeout: isVideo ? 40000 : 15000,
    });

    // Fallback for videos if coomer.st root 404s/fails: try direct storage nodes
    if (isVideo && !upstream.ok && upstream.status !== 206) {
      const fallbackNodes = ["https://n1.coomer.st", "https://n2.coomer.st", "https://n3.coomer.st", "https://n4.coomer.st"];
      for (const node of fallbackNodes) {
        try {
          const fallbackRes = await fetchWithDoH(`${node}/data${mediaPath}`, {
            headers,
            timeout: 10000,
          });
          if (fallbackRes.ok || fallbackRes.status === 206) {
            upstream = fallbackRes;
            break;
          }
        } catch (_) {}
      }
    }

    if (!upstream.ok && upstream.status !== 206) {
      return res.status(upstream.status).send("Media not found");
    }

    res.status(upstream.status);
    for (const [key, val] of upstream.headers.entries()) {
      const lk = key.toLowerCase();
      if (["content-length", "content-range", "accept-ranges"].includes(lk)) {
        res.setHeader(key, val);
      } else if (lk === "content-type") {
        res.setHeader("Content-Type", isVideo ? (mediaPath.endsWith(".webm") ? "video/webm" : "video/mp4") : val);
      }
    }
    if (!res.getHeader("Content-Type")) {
      res.setHeader("Content-Type", isVideo ? "video/mp4" : "image/jpeg");
    }
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "public, max-age=86400");
    upstream.body.pipe(res);
  } catch (err) {
    console.error("[Coomer Media Proxy Error]", err.message);
    res.status(500).send("Proxy media error: " + err.message);
  }
});

// ==========================================
// FAPELLO.COM API ROUTES
// ==========================================
app.get("/api/fapello/list", async (req, res) => {
  try {
    const { page = 1, search = "", sort = "trending" } = req.query;
    const { scrapeFapelloList } = await import("./_lib/scraperFapello.js");
    const list = await scrapeFapelloList({
      page: parseInt(page) || 1,
      search: search ? String(search).trim() : "",
      sort: sort || "trending",
    });

    const mapped = list.map((item) => ({
      ...item,
      cover_url: item.cover_url
        ? `/api/proxy?url=${encodeURIComponent(item.cover_url)}&referer=${encodeURIComponent("https://fapello.com/")}`
        : "",
    }));

    res.json({ success: true, page: parseInt(page) || 1, models: mapped });
  } catch (error) {
    console.error("[Fapello List Error]", error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get(/^\/api\/fapello\/model\/(.*)$/, async (req, res) => {
  try {
    const slug = req.params[0];
    if (!slug) return res.status(400).json({ success: false, error: "Missing model slug" });

    const { scrapeFapelloModel } = await import("./_lib/scraperFapello.js");
    const data = await scrapeFapelloModel(slug);

    const mappedPosts = (data.posts || []).map((post) => ({
      ...post,
      cover_url: post.cover_url
        ? `/api/proxy?url=${encodeURIComponent(post.cover_url)}&referer=${encodeURIComponent("https://fapello.com/")}`
        : "",
      full_url: post.full_url
        ? `/api/proxy?url=${encodeURIComponent(post.full_url)}&referer=${encodeURIComponent("https://fapello.com/")}`
        : (post.cover_url ? `/api/proxy?url=${encodeURIComponent(post.cover_url)}&referer=${encodeURIComponent("https://fapello.com/")}` : ""),
    }));

    res.json({
      success: true,
      data: {
        ...data,
        avatar: data.avatar
          ? `/api/proxy?url=${encodeURIComponent(data.avatar)}&referer=${encodeURIComponent("https://fapello.com/")}`
          : "",
        posts: mappedPosts,
        media: mappedPosts,
      },
    });
  } catch (error) {
    console.error("[Fapello Model Error]", error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Bunkr / Balbums telah dinonaktifkan dan digantikan oleh Oreno3D (/api/oreno3d/*).

// ==========================================
// REALBOORU API ROUTES
// ==========================================
app.get("/api/realbooru/posts", async (req, res) => {
  try {
    const { tags = "", page = 1 } = req.query;
    const { getRealbooruPosts } = await import("./_lib/scraperRealbooru.js");
    const data = await getRealbooruPosts({ tags, page: parseInt(page) || 1 });
    res.json(data);
  } catch (err) {
    console.error("[Realbooru Posts Error]", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/realbooru/post/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { getRealbooruPost } = await import("./_lib/scraperRealbooru.js");
    const data = await getRealbooruPost(id);
    res.json(data);
  } catch (err) {
    console.error("[Realbooru Post Detail Error]", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/realbooru/tags", async (req, res) => {
  try {
    const { search = "" } = req.query;
    const { getRealbooruTags } = await import("./_lib/scraperRealbooru.js");
    const data = await getRealbooruTags(search);
    res.json(data);
  } catch (err) {
    console.error("[Realbooru Tags Error]", err.message);
    res.status(500).json({ error: err.message });
  }
});

// Media proxy for Realbooru images and videos
app.get("/api/realbooru/media", async (req, res) => {
  const { url: targetUrl } = req.query;
  if (!targetUrl) return res.status(400).send("Missing url parameter");

  try {
    const { fetchWithDoH } = await import("./_lib/dohAgent.js");
    const isVideo = /\.(mp4|webm|mov)(\?|$)/i.test(targetUrl);
    const headers = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      "Referer": "https://realbooru.com/",
    };
    if (req.headers.range) headers["Range"] = req.headers.range;

    const upstream = await fetchWithDoH(targetUrl, { headers, timeout: 30000 });

    if (!upstream.ok && upstream.status !== 206) {
      return res.status(upstream.status).send("Media fetch failed");
    }

    res.status(upstream.status);
    for (const [key, val] of upstream.headers.entries()) {
      const lk = key.toLowerCase();
      if (["content-length", "content-range", "accept-ranges"].includes(lk)) {
        res.setHeader(key, val);
      } else if (lk === "content-type") {
        res.setHeader("Content-Type", isVideo ? "video/mp4" : val);
      }
    }
    if (!res.getHeader("Content-Type")) {
      res.setHeader("Content-Type", isVideo ? "video/mp4" : "image/jpeg");
    }
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "public, max-age=86400");
    upstream.body.pipe(res);
  } catch (err) {
    console.error("[Realbooru Media Proxy Error]", err.message);
    res.status(500).send("Realbooru media proxy error: " + err.message);
  }
});



app.get("/api/hnime/search", async (req, res) => {
  try {
    let { q, page } = req.query;
    page = parseInt(page) || 1;

    const { scrapePornavHDSearch } = await import("./_lib/scraper.js");
    const posts = await scrapePornavHDSearch(q, page);

    res.json({
      hits: JSON.stringify(posts),
      page: page,
      nbPages: 50,
      hitsPerPage: posts.length,
    });
  } catch (err) {
    console.error(`[Puppeteer] Search Error:`, err);
    res
      .status(500)
      .json({ error: "Failed to fetch data", details: err.message });
  }
});

// Video Details Endpoint (Scraper)
app.get(/^\/api\/hnime\/video\/(.*)$/, async (req, res) => {
  const slug = req.params[0];

  try {
    const { scrapePornavHDVideo } = await import("./_lib/scraper.js");
    const videoData = await scrapePornavHDVideo(slug);

    if (!videoData) throw new Error("Failed to retrieve content from PornavHD.");

    res.json({
      id: slug,
      slug: slug,
      name: videoData.title || slug,
      iframe_url: videoData.embedUrl || null,
      original_url: videoData.originalUrl || `https://pornavhd.com/${slug}/`,
      description: videoData.embedUrl ? "Video scraped via Puppeteer from PornavHD." : "Cloudflare protection active or embed not directly accessible.",
      cover_url: videoData.coverUrl || "https://static.pornavhd.com/img/logo_PornavHD-9Kl5M1Y.svg",
      error: videoData.error || (!videoData.embedUrl ? "Cloudflare protection blocked automated embed scraping." : null),
      sources: [],
      files: []
    });
  } catch (e) {
    console.error("[PornavHD/Hnime] Error:", e.message);
    res.status(200).json({
      id: slug,
      slug: slug,
      name: slug,
      iframe_url: null,
      original_url: `https://pornavhd.com/${slug}/`,
      cover_url: "https://static.pornavhd.com/img/logo_PornavHD-9Kl5M1Y.svg",
      error: e.message
    });
  }
});

// PornavHD Detail Endpoint
app.get("/api/PornavHD/detail", async (req, res) => {
  const { slug } = req.query;
  if (!slug) return res.status(400).json({ error: "Slug is required" });

  try {
    // Try domains until one works
    const domains = [
      "https://pornavhd.com",
      "https://pornavhd.com",
      "https://pornavhd.com",
      "https://pornavhd.com",
    ];
    let html = null;
    let usedDomain = "";

    for (const domain of domains) {
      try {
        const url = `${domain}/a/${slug}`;
        console.log(`[PornavHD] Trying detail: ${url}`);
        html = await fetchWithFallback(url, getNekoHeaders());
        if (
          html &&
          !html.includes("404 Not Found") &&
          (html.includes("grid-images_box") || html.includes("group/item"))
        ) {
          usedDomain = domain;
          break;
        }
      } catch (e) {
        console.warn(`[PornavHD] Failed ${domain}: ${e.message}`);
      }
    }

    if (!html || !usedDomain) {
      throw new Error("Album not found on any PornavHD domain");
    }

    const $ = cheerio.load(html);
    const title = $("h1").first().text().trim() || $("title").text().trim();
    const files = [];

    // Parse Files (Both new and old layouts)
    // Layout A: div.relative.group/item
    $("div.relative.group\\/item").each((i, el) => {
      const link = $(el).find("a[href*='/f/']").first();
      const href = link.attr("href");
      const thumb = $(el).find("img").attr("src");
      const name = $(el).find("p").first().text().trim() || link.text().trim();

      if (href) {
        const fileSlugMatch = /\/f\/([a-zA-Z0-9]+)/.exec(href);
        if (fileSlugMatch) {
          files.push({
            slug: fileSlugMatch[1],
            name: name,
            thumb: thumb,
            domain: usedDomain, // store domain to construct file URL
          });
        }
      }
    });

    // Layout B: grid-images_box (older?)
    if (files.length === 0) {
      $(".grid-images_box").each((i, el) => {
        const link = $(el).closest("a") || $(el).find("a").first();
        const href = link.attr("href");
        // ... (similar extraction)
        // For brevity, relying on the robust one mostly.
        if (href && href.includes("/f/")) {
          const fileSlugMatch = /\/f\/([a-zA-Z0-9]+)/.exec(href);
          if (fileSlugMatch) {
            const thumb = $(el).find("img").attr("src");
            files.push({
              slug: fileSlugMatch[1],
              name: "File " + (i + 1),
              thumb: thumb,
              domain: usedDomain,
            });
          }
        }
      });
    }

    console.log(`[PornavHD] Found ${files.length} files in album.`);

    // Helper to determine type
    const getType = (name) => {
      const ext = name.split(".").pop().toLowerCase();
      if (["mp4", "mkv", "webm", "avi", "mov", "m4v"].includes(ext))
        return "video";
      if (["jpg", "jpeg", "png", "gif", "webp"].includes(ext)) return "image";
      return "file";
    };

    // Extract raw video URL for the FIRST video found (to be efficient)
    // We can do this lazily on frontend, but for "sources" we want valid links.
    // NOTE: Generating "sources" for ALL files is slow if we have to fetch every page.
    // STRATEGY: Return the file page URL as the "src" and let a centralized Play/Proxy endpoint handle the extraction.
    // BUT user wants "Raw Video".
    // Let's extract the FIRST video immediately so the main player works.

    let defaultVideoUrl = "";
    const firstVideo = files.find((f) => getType(f.name) === "video");

    if (firstVideo) {
      try {
        const filePageUrl = `${firstVideo.domain}/f/${firstVideo.slug}`;
        console.log(`[PornavHD] Extracting raw video from: ${filePageUrl}`);
        const fileHtml = await fetchWithFallback(filePageUrl, getNekoHeaders());

        // Robust extraction similar to CavPorn/Nekopoi
        const $f = cheerio.load(fileHtml);
        let rawSrc = "";

        // 1. Look for <video> or <source>
        rawSrc =
          $f("source[src*='.mp4']").attr("src") || $f("video").attr("src");

        // 2. Regex in scripts (mediaUrl | linkUrl)
        if (!rawSrc) {
          const match =
            /mediaUrl\s*=\s*["']([^"']+)["']/.exec(fileHtml) ||
            /linkUrl\s*=\s*["']([^"']+)["']/.exec(fileHtml) ||
            /downloadUrl\s*=\s*["']([^"']+)["']/.exec(fileHtml);
          if (match) rawSrc = match[1];
        }

        // 3. Look for the "Download" button href
        if (!rawSrc) {
          rawSrc = $f("a.btn-main:contains('Download')").attr("href");
        }

        if (rawSrc) defaultVideoUrl = rawSrc;
      } catch (e) {
        console.error("Failed to extract default video:", e.message);
      }
    }

    // Build Sources List
    const sources = files.map((f, i) => {
      const type = getType(f.name);
      return {
        name: f.name,
        type: type,
        // For images, we can guess the direct link or valid thumb
        url:
          type === "image"
            ? f.thumb.replace("/thumbs/", "/")
            : `${f.domain}/f/${f.slug}`,
        slug: f.slug,
        domain: f.domain,
        isDefault: firstVideo && f.slug === firstVideo.slug,
      };
    });

    res.json({
      id: slug,
      slug: slug,
      name: title,
      description: "Scraped from PornavHD via Reddit",
      views: 0,
      poster_url: firstVideo?.thumb || "",
      // If we found a direct link for the default video, pass it.
      // Otherwise frontend uses the /f/ link (which we need to handle in proxy or frontend)
      rawVideoUrls: defaultVideoUrl
        ? [{ url: defaultVideoUrl, referer: usedDomain }]
        : [],
      sources: sources,
    });
  } catch (err) {
    console.error("PornavHD Detail Error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// Generic Proxy for Streams (m3u8/ts) & Images/Videos
app.get("/api/proxy", async (req, res) => {
  const { url, referer } = req.query;
  if (!url) return res.status(400).send("URL required");

  try {
    const decodedUrl = decodeURIComponent(url);
    const decodedReferer = referer ? decodeURIComponent(referer) : null;

    // Default neutral headers (do not forward visitor User-Agent or Cookie upstream)
    const headers = {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    };

    // Add Referer if provided
    if (decodedReferer) {
      headers["Referer"] = decodedReferer;
      headers["Origin"] = new URL(decodedReferer).origin;
    }

    // Forward Range header if present (Cap chunk size to 2.5MB for Vercel payload limit)
    if (req.headers.range) {
      const m = req.headers.range.match(/bytes=(\d+)-(\d*)/);
      if (m) {
        const MAX_CHUNK = 2.5 * 1024 * 1024;
        const start = parseInt(m[1], 10);
        const reqEnd = m[2] ? parseInt(m[2], 10) : start + MAX_CHUNK - 1;
        const cappedEnd = Math.min(reqEnd, start + MAX_CHUNK - 1);
        headers["Range"] = `bytes=${start}-${cappedEnd}`;
      } else {
        headers["Range"] = req.headers.range;
      }
    }

    if (req.headers["x-version"]) {
      headers["X-Version"] = req.headers["x-version"];
    }

    let response;
    try {
      console.log(`[Proxy] Attempting Direct: ${decodedUrl}`);
      response = await fetch(decodedUrl, { headers, redirect: "manual", timeout: 10000 });
    } catch (e) {
      console.warn(`[Proxy] Direct Fetch Error: ${e.message}`);
    }

    // Fallback 0: Try DoH Direct if standard fetch failed (ISP DNS block)
    if (!response) {
      try {
        const { fetchWithDoH } = await import("./_lib/dohAgent.js");
        console.log(`[Proxy] Trying DoH Direct: ${decodedUrl}`);
        response = await fetchWithDoH(decodedUrl, { headers, redirect: "manual", timeout: 15000 });
      } catch (dohErr) {
        console.warn(`[Proxy] DoH Direct Error: ${dohErr.message}`);
      }
    }

    // Fallback if direct failed or returned 403/404 (and not a redirect)
    if (
      !response ||
      (!response.ok && response.status !== 302 && response.status !== 301)
    ) {
      console.warn(
        `[Proxy] Direct failed: ${response ? response.status : "Network Error"}. Trying Fallback...`,
      );
      
      // Auto-correction for Hanime domains
      let targetUrl = decodedUrl;
      if (decodedUrl.includes("streamable.cloud")) {
        targetUrl = decodedUrl.replace("streamable.cloud", "weeb.hanime.tv");
        console.log(`[Proxy] Auto-correcting Hanime domain: ${targetUrl}`);
      }

      try {
        // Fallback 1: CorsProxy.io
        console.log(`[Proxy] Trying Fallback 1: CorsProxy`);
        const fallbackUrl = `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`;
        response = await fetch(fallbackUrl);
        
        if (!response.ok) {
           throw new Error(`CorsProxy returned ${response.status}`);
        }
        console.log(`[Proxy] Fallback 1 Success: ${response.status}`);
      } catch (fallbackErr) {
        console.warn(`[Proxy] Fallback 1 Failed: ${fallbackErr.message}`);
        try {
          // Fallback 2: AllOrigins RAW
          console.log(`[Proxy] Trying Fallback 2: AllOrigins RAW`);
          const allOriginsUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`;
          response = await fetch(allOriginsUrl);
          console.log(`[Proxy] Fallback 2 Status: ${response.status}`);
        } catch (allOriginsErr) {
          console.error(`[Proxy] Fallback 2 Error: ${allOriginsErr.message}`);
          if (!response) return res.status(500).send("Proxy Error: " + allOriginsErr.message);
        }
      }
    }

    // Follow redirect if 301/302/307/308
    if (
      response &&
      (response.status === 301 ||
        response.status === 302 ||
        response.status === 307 ||
        response.status === 308)
    ) {
      const loc = response.headers.get("location");
      if (loc) {
        const nextUrl = new URL(loc, decodedUrl).href;
        try {
          console.log(`[Proxy] Following redirect to: ${nextUrl}`);
          response = await fetch(nextUrl, { headers });
        } catch (redirErr) {
          console.warn("[Proxy] Follow redirect failed:", redirErr.message);
        }
      }
    }

    if (!response.ok && response.status !== 206)
      console.warn(`Proxy fetch warning: ${response.status} for ${decodedUrl}`);

    // Forward important headers
    const contentType = response.headers.get("content-type");
    const contentRange = response.headers.get("content-range");
    const contentLength = response.headers.get("content-length");
    const acceptRanges = response.headers.get("accept-ranges");

    res.setHeader("Content-Type", contentType || "application/octet-stream");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Credentials", "true"); // Allow cookies

    if (contentRange) res.setHeader("Content-Range", contentRange);
    if (contentLength) res.setHeader("Content-Length", contentLength);
    if (acceptRanges) res.setHeader("Accept-Ranges", acceptRanges);

    // If download flag is set, force Content-Disposition attachment
    if (req.query.download === "1" || req.query.download === "true") {
      const rawName = req.query.filename || "download";
      const safeName = String(rawName).replace(/["\r\n]/g, "");
      res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
      res.setHeader(
        "Access-Control-Expose-Headers",
        "Content-Disposition, Content-Length, Content-Range"
      );
    }

    // Forward Set-Cookie (Rewrite Domain to localhost)
    const rawSetCookie = response.headers.get("set-cookie");
    if (rawSetCookie) {
      // Removing 'Domain=...' and 'Secure' and 'SameSite=...' to ensure browser accepts it on localhost
      // Simple strategy: Split multiple cookies and clean them
      const cookies = rawSetCookie.split(/,(?=\s*[^;]+=[^;]+)/g);
      const cleanedCookies = cookies.map((c) => {
        return c
          .replace(/Domain=[^;]+;?/gi, "")
          .replace(/Secure;?/gi, "")
          .replace(/SameSite=[^;]+;?/gi, "");
      });
      res.setHeader("Set-Cookie", cleanedCookies);
    }

    // Set status code (200 or 206)
    res.status(response.status);

    // If it's a playlist (m3u8), rewrites needed
    if (
      contentType &&
      (contentType.includes("mpegurl") ||
        contentType.includes("m3u8") ||
        decodedUrl.endsWith(".m3u8"))
    ) {
      const text = await response.text();
      const host = `https://${req.headers.host}`; // Vercel uses HTTPS

      // Rewrite absolute URLs to go through proxy
      const rewritten = text.replace(/(https?:\/\/[^\s"']+)/g, (match) => {
        let replacement = `${host}/api/proxy?url=${encodeURIComponent(match)}`;
        if (decodedReferer)
          replacement += `&referer=${encodeURIComponent(decodedReferer)}`;
        return replacement;
      });

      // Rewrite relative URLs (lines starting with neither # nor http)
      // m3u8 lines: stream_1080p.m3u8 or segment_001.ts
      // We need to resolve them against the original URL base.
      const baseUrl = decodedUrl.substring(0, decodedUrl.lastIndexOf("/") + 1);

      const rewrittenRelative = rewritten.replace(
        /^[^#\s](?!http)(.+)$/gm,
        (match) => {
          // If it was already rewritten by the absolute regex, skip (but regex above catches http)
          // If line doesn't start with http, it's relative.
          if (match.startsWith("http")) return match;

          const absolute = new URL(match, baseUrl).href;
          let replacement = `${host}/api/proxy?url=${encodeURIComponent(absolute)}`;
          if (decodedReferer)
            replacement += `&referer=${encodeURIComponent(decodedReferer)}`;
          return replacement;
        },
      );

      res.send(rewrittenRelative);
    } else {
      // Pipe the stream directly instead of buffering!
      response.body.pipe(res);

      // Handle errors during streaming
      response.body.on("error", (err) => {
        console.error("Stream Body Error:", err);
        res.end();
      });
    }
  } catch (err) {
    console.error("Proxy Error:", err.message);
    if (!res.headersSent) res.status(500).send(err.message);
  }
});

// --- Rule34 Integration ---
const R34_USER_ID = "5762968";
const R34_API_KEY =
  "3e73144a2a715c380366a52084f878446dcf717cbac9e14e1f5421e64eb7f4e8237a5fef5fd33474d0fcd046623d4e471fbf9da3485f6b1d2ae1c29ce8fb8233";
const R34_BASE =
  "https://api.rule34.xxx/index.php?page=dapi&s=post&q=index&json=1";

// Tags Endpoint
app.get("/api/r34/tags", async (req, res) => {
  try {
    const { limit } = req.query;
    // q=index for tags
    const targetUrl = `https://api.rule34.xxx/index.php?page=dapi&s=tag&q=index&limit=${
      limit || 30
    }&json=1&order=count`;
    console.log(`Fetching Rule34 Tags: ${targetUrl}`);

    const response = await fetch(targetUrl);

    if (!response.ok) {
      throw new Error(`R34 Tags Error: ${response.status}`);
    }

    const text = await response.text();
    if (!text) return res.json([]);

    try {
      const data = JSON.parse(text);
      res.json(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error("Tags JSON Parse Error:", text);
      res.json([]);
    }
  } catch (err) {
    console.error("Rule34 Tags Error:", err.message);
    res.status(500).json([]);
  }
});

// Posts Endpoint
app.get("/api/r34/posts", async (req, res) => {
  try {
    const { tags, limit, pid } = req.query; // pid = page id

    // Enforce Blacklist (No LGBT/Gay/Futa/Furry content as requested)
    const blacklist = " -gay -yaoi -male_on_male -bara -futanari -furry";
    const statusTags = "";

    // Combine user tags with blacklist
    const searchTags = (tags || "") + blacklist + statusTags;

    // Construct query
    const params = new URLSearchParams({
      limit: limit || 20,
      pid: pid || 0,
      tags: searchTags.trim(),
      user_id: R34_USER_ID,
      api_key: R34_API_KEY,
    });

    const targetUrl = `${R34_BASE}&${params.toString()}`;

    console.log(`Fetching Rule34: ${tags || "All"} (Page ${pid})`);

    const response = await fetch(targetUrl);
    if (!response.ok) {
      throw new Error(`Rule34 API responded with status ${response.status}`);
    }

    const text = await response.text();
    if (!text) {
      return res.json([]); // empty result
    }

    const data = JSON.parse(text);
    res.json(data);
  } catch (err) {
    console.error("Rule34 Proxy Error:", err.message);
    res.status(500).json({ error: "Failed to fetch rule34 posts" });
  }
});

// --- Rule34Video.com Endpoints ---
app.get("/api/rule34video/list", async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const search = req.query.search || "";
    const data = await scrapeRule34VideoList(page, search);
    res.json(data);
  } catch (error) {
    console.error("Rule34Video List API Error:", error.message);
    res.status(500).json({ error: error.message || "Failed to fetch videos" });
  }
});

app.get("/api/rule34video/detail", async (req, res) => {
  try {
    const slug = req.query.slug;
    if (!slug) return res.status(400).json({ error: "Slug is required" });
    const data = await scrapeRule34VideoDetail(slug);
    res.json(data);
  } catch (error) {
    console.error("Rule34Video Detail API Error:", error.message);
    res.status(500).json({ error: error.message || "Failed to fetch details" });
  }
});

// ==========================================
// COSPLAY TELE API
// ==========================================

// Helper to parse CosplayTele Posts
const parseCosplayPosts = ($) => {
  const posts = [];
  $(".col.post-item").each((i, el) => {
    const $el = $(el);
    const titleEl = $el.find(".box-text .post-title a");
    const imgEl = $el.find(".box-image img");

    const title = titleEl.text().trim();
    const url = titleEl.attr("href");
    const thumbnail = imgEl.attr("src") || imgEl.attr("data-src");
    const proxiedThumbnail = thumbnail
      ? `/api/proxy/image?url=${encodeURIComponent(thumbnail)}`
      : null;

    // Extract ID/Slug from URL (e.g., https://cosplaytele.com/fern-16/ -> fern-16)
    const slug = url ? url.split("/").filter(Boolean).pop() : null;

    if (title && url) {
      posts.push({
        id: slug,
        slug: slug,
        title,
        url,
        thumbnail: proxiedThumbnail,
        service: "cosplaytele",
      });
    }
  });
  return posts;
};

app.get("/api/cosplay/latest", async (req, res) => {
  const page = req.query.page || 1;
  const url = `https://cosplaytele.com/page/${page}/`;

  try {
    const html = await fetchWithFallback(url);
    const $ = cheerio.load(html);
    const posts = parseCosplayPosts($);
    res.json(posts);
  } catch (error) {
    console.error("CosplayTele Latest Error:", error);
    res.status(500).json({ error: "Failed to fetch cosplay data" });
  }
});

app.get("/api/cosplay/search", async (req, res) => {
  const { q, page = 1 } = req.query;
  const url = `https://cosplaytele.com/page/${page}//?s=${encodeURIComponent(q)}`;

  try {
    const html = await fetchWithFallback(url);
    const $ = cheerio.load(html);
    const posts = parseCosplayPosts($);
    res.json(posts);
  } catch (error) {
    console.error("CosplayTele Search Error:", error);
    res.status(500).json({ error: "Failed to search cosplay data" });
  }
});

app.get("/api/cosplay/videos", async (req, res) => {
  const page = req.query.page || 1;
  const url = `https://cosplaytele.com/category/video-cosplay/page/${page}/`;

  try {
    const html = await fetchWithFallback(url);
    const $ = cheerio.load(html);
    const posts = parseCosplayPosts($);
    res.json(posts);
  } catch (error) {
    console.error("CosplayTele Videos Error:", error);
    res.status(500).json({ error: "Failed to fetch cosplay videos" });
  }
});

app.get("/api/cosplay/detail", async (req, res) => {
  const { url } = req.query; // Expecting full URL or build it from slug? Let's take full URL or slug.
  // Ideally frontend sends slug, we build URL.
  // But let's support "slug" param to be consistent.

  // If param is 'slug', build url.
  let targetUrl = url;
  if (!url && req.query.slug) {
    targetUrl = `https://cosplaytele.com/${req.query.slug}/`;
  }

  if (!targetUrl) return res.status(400).json({ error: "Missing url or slug" });

  try {
    const html = await fetchWithFallback(targetUrl);
    const $ = cheerio.load(html);

    const title = $("h1.entry-title").text().trim();
    const images = [];

    // Extract Images
    $(".entry-content img").each((i, el) => {
      const src = $(el).attr("src") || $(el).attr("data-src");
      if (src && !src.includes("logo") && !src.includes("icon")) {
        // Use internal proxy
        images.push(`/api/proxy/image?url=${encodeURIComponent(src)}`);
      }
    });

    // Extract Video Iframes (Multiple)
    // Strategy 1: Look for iframes (streams)
    const rawVideoUrls = [];
    const videoPromises = [];
    const videoIframes = [];

    $("iframe").each((i, el) => {
      const src = $(el).attr("src");
      if (src) {
        videoIframes.push(`/api/proxy/cossora?url=${encodeURIComponent(src)}`);

        // Also try to extract raw video URL for HLS player
        const p = (async () => {
          try {
            // console.log(`[Nekopoi] Fetching iframe: ${src}`);
            const iframeHtml = await fetchWithFallback(src, {
              Referer: "https://nekopoi.care/",
            });

            // 1. Try Packer unpacking
            if (iframeHtml.includes("eval(function(p,a,c,k,e,d)")) {
              const packedMatch =
                /eval\(function\(p,a,c,k,e,d\)[\s\S]*?\.split\('\|'\)\)\)/.exec(
                  iframeHtml,
                );
              if (packedMatch) {
                const unpacked = unpack(packedMatch[0]);
                // console.log(`[Nekopoi] Unpacked: ${unpacked.substring(0, 50)}...`);

                // Find file: or src:
                const fileMatch =
                  /file\s*:\s*["']([^"']+)["']/.exec(unpacked) ||
                  /src\s*:\s*["']([^"']+)["']/.exec(unpacked);
                if (fileMatch && fileMatch[1]) {
                  const vUrl = fileMatch[1];
                  if (vUrl.includes(".m3u8") || vUrl.includes(".mp4")) {
                    rawVideoUrls.push({
                      url: vUrl,
                      referer: new URL(src).origin + "/",
                    });
                  }
                }
              }
            }

            // 2. Try Direct Regex
            const m3u8Match = /["']([^"']+\.m3u8[^"']*)["']/.exec(iframeHtml);
            if (m3u8Match) {
              rawVideoUrls.push({
                url: m3u8Match[1],
                referer: new URL(src).origin + "/",
              });
            }
          } catch (e) {
            console.warn(
              `[Nekopoi] Failed to extract raw video from ${src}: ${e.message}`,
            );
          }
        })();
        videoPromises.push(p);
      }
    });

    // Wait for all iframe extractions (capped time to avoid slow response)
    if (videoPromises.length > 0) {
      await Promise.allSettled(videoPromises);
    }

    // Extract Download Links
    const downloadLinks = [];
    $("a").each((i, el) => {
      const text = $(el).text().trim();
      const href = $(el).attr("href");
      const lowerText = text.toLowerCase();

      if (
        href &&
        (lowerText.includes("download") ||
          lowerText.includes("mediafire") ||
          lowerText.includes("gofile") ||
          lowerText.includes("mega.nz") ||
          lowerText.includes("sorafolder"))
      ) {
        downloadLinks.push({ label: text, url: href });
      }
    });

    res.json({
      title,
      images,
      videoIframes, // Return array
      downloadLinks,
      originalUrl: url,
    });
  } catch (error) {
    console.error("Nekopoi Detail Error:", error.message);
    res.status(500).json({ error: "Failed to fetch detail" });
  }
});

// ==========================================
// ORENO3D / IWARA API
// ==========================================
// Source: Iwara Public API (no auth required)
// Docs: https://api.iwara.tv

const IWARA_API = "https://api.iwara.tv";
const IWARA_FILES = "https://files.iwara.tv";
const IWARA_IMG = "https://i.iwara.tv";

const IWARA_LIST_CACHE = new Map();
const IWARA_DETAIL_CACHE = new Map();
const IWARA_CACHE_TTL_MS = 5 * 60 * 1000;

// Map our sort keys to Iwara API sort params
const IWARA_SORT = {
  trending:   "trending",
  popular:    "trending",
  latest:     "date",
  new:        "date",
  rated:      "likes",
  likes:      "likes",
  views:      "views",
  popularity: "popularity",
};

const formatIwaraDuration = (seconds) => {
  const s = Number(seconds);
  if (!Number.isFinite(s) || s <= 0) return null;
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
};

const toHttpsUrl = (u) => {
  if (!u) return null;
  return u.startsWith("//") ? `https:${u}` : u;
};

// Build thumbnail URL from Iwara customThumbnail, file id, or YouTube embed
const iwaraThumbnail = (video) => {
  if (video?.customThumbnail?.id) {
    const fileName = video.customThumbnail.name || `${video.customThumbnail.id}.jpg`;
    return `${IWARA_IMG}/image/thumbnail/${video.customThumbnail.id}/${fileName}`;
  }
  if (!video?.file?.id) {
    if (video?.embedUrl) {
      const yt = String(video.embedUrl).match(/(?:youtu\.be\/|v=|embed\/)([A-Za-z0-9_-]{6,})/);
      if (yt) return `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`;
    }
    return null;
  }
  const idx = String(video.thumbnail ?? 0).padStart(2, "0");
  return `${IWARA_IMG}/image/thumbnail/${video.file.id}/thumbnail-${idx}.jpg`;
};

const proxyIwaraImg = (rawUrl) =>
  rawUrl
    ? `/api/proxy/image?url=${encodeURIComponent(rawUrl)}&referer=${encodeURIComponent("https://www.iwara.tv/")}`
    : null;

// Normalize a video item from Iwara API to our common shape
const normalizeIwaraVideo = (v) => {
  const thumbRaw = iwaraThumbnail(v);
  const rawTags = (v.tags || [])
    .map((t) => (typeof t === "string" ? t : t?.id || t?.name || ""))
    .filter(Boolean);
  return {
    id:        v.id,
    slug:      v.id,
    iwaraId:   v.id,
    iwaraSlug: v.slug || "",
    title:     v.title || "Untitled",
    // Pass referer so proxy/image sends Referer: https://www.iwara.tv/
    thumbnail: proxyIwaraImg(thumbRaw),
    duration:  formatIwaraDuration(v.file?.duration),
    views:     v.numViews  ?? 0,
    likes:     v.numLikes  ?? 0,
    comments:  v.numComments ?? 0,
    author:    v.user?.name || v.user?.username || "",
    authorUsername: v.user?.username || "",
    date:      v.createdAt ? v.createdAt.split("T")[0] : "",
    tags:      filterBlockedTags(rawTags),
    rating:    v.rating || "",
    embedUrl:  v.embedUrl || null,
    externalVideoUrl: `https://www.iwara.tv/video/${v.id}/${v.slug || ""}`,
    originalUrl:      `https://www.iwara.tv/video/${v.id}`,
    // Pass iwaraVideoId explicitly for detail page
    iwaraVideoId: v.id,
  };
};


// ── Iwara API helper: full browser headers + proxy fallback ──────
const IWARA_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Accept": "application/json, text/plain, */*",
  "Accept-Language": "en-US,en;q=0.9",
  "Accept-Encoding": "gzip, deflate, br",
  "Origin": "https://www.iwara.tv",
  "Referer": "https://www.iwara.tv/",
  "Sec-Ch-Ua": '"Chromium";v="124", "Google Chrome";v="124"',
  "Sec-Ch-Ua-Mobile": "?0",
  "Sec-Ch-Ua-Platform": '"Windows"',
  "Sec-Fetch-Dest": "empty",
  "Sec-Fetch-Mode": "cors",
  "Sec-Fetch-Site": "same-site",
  "Connection": "keep-alive",
};

const iwaraFetch = async (url, customHeaders = {}) => {
  const hasCustom = customHeaders && Object.keys(customHeaders).length > 0;

  // 1. Try direct DoH first
  try {
    const { fetchWithDoH } = await import("./_lib/dohAgent.js");
    const directRes = await fetchWithDoH(url, {
      headers: { ...IWARA_HEADERS, ...customHeaders },
      timeout: 6000,
    });
    if (directRes.ok) {
      const txt = await directRes.text();
      if (txt && !txt.trim().startsWith("<")) {
        return JSON.parse(txt);
      }
    }
  } catch {
    // Fall through to ZenRows
  }

  // 2. Fallback via ZenRows (custom_headers for signed X-Version fileUrl, js_render for Cloudflare JSON API)
  try {
    const zenUrl = hasCustom
      ? buildZenRowsUrl(url, { custom_headers: "true" })
      : buildZenRowsUrl(url, { js_render: "true" });

    console.log(`[Iwara ZenRows] Fetching ${url}`);
    const r = await axios.get(zenUrl, {
      headers: hasCustom
        ? {
            Origin: "https://www.iwara.tv",
            Referer: "https://www.iwara.tv/",
            ...customHeaders,
          }
        : undefined,
      timeout: 25000,
    });

    if (typeof r.data === "string") {
      try {
        return JSON.parse(r.data);
      } catch (err) {
        console.error("[Iwara ZenRows JSON Parse Error]", err.message);
        throw new Error("Iwara returned invalid JSON (possibly Cloudflare block HTML)");
      }
    }
    return r.data;
  } catch (e) {
    console.error("[Iwara ZenRows Error]:", e.message);
    if (e.response && e.response.status === 404) {
      throw new Error("Iwara returned 404 Not Found (Video deleted)");
    }
    throw new Error("Failed to fetch from Iwara via ZenRows");
  }
};

// ── Debug endpoint ────────────────────────────────────────────────
app.get("/api/oreno3d/debug", async (req, res) => {
  const results = {};
  const testUrls = {
    direct_bare:    "https://api.iwara.tv/videos?page=0&limit=4&sort=date",
    direct_ecchi:   "https://api.iwara.tv/videos?page=0&limit=4&sort=date&rating=ecchi",
    proxy_bare:     `https://api.allorigins.win/raw?url=${encodeURIComponent("https://api.iwara.tv/videos?page=0&limit=4&sort=date")}`,
    proxy_ecchi:    `https://api.allorigins.win/raw?url=${encodeURIComponent("https://api.iwara.tv/videos?page=0&limit=4&sort=date&rating=ecchi")}`,
  };
  for (const [key, url] of Object.entries(testUrls)) {
    try {
      const r = await axios.get(url, { headers: IWARA_HEADERS, timeout: 8000 });
      const data = typeof r.data === "string" ? JSON.parse(r.data) : r.data;
      results[key] = { status: r.status, count: data?.results?.length ?? data?.count ?? "ok", sample_id: data?.results?.[0]?.id || "N/A" };
    } catch(e) {
      results[key] = { error: e.message.slice(0, 80), status: e.response?.status };
    }
  }
  res.json(results);
});

// ── Dedicated Oreno3D Thumbnail Proxy (Photon CDN -> DoH -> ZenRows + MIME Sniff) ──
app.get("/api/oreno3d/image", async (req, res) => {
  const { url: rawUrl } = req.query;
  if (!rawUrl) return res.status(400).send("Missing URL");

  const sniffMime = (buf, fallbackType = "") => {
    if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      return "image/jpeg";
    }
    if (
      buf.length >= 4 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    ) {
      return "image/png";
    }
    if (buf.length >= 4 && buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
      return "image/gif";
    }
    if (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    ) {
      return "image/webp";
    }
    if (fallbackType && fallbackType.startsWith("image/")) {
      return fallbackType;
    }
    return null;
  };

  const tryLoadBuffer = async (target, headers = {}) => {
    try {
      const r = await fetchWithTimeout(target, { headers }, 8000);
      if (!r.ok) return null;
      const ct = r.headers.get("content-type") || "";
      if (ct.includes("text/html")) return null;
      const arr = Buffer.from(await r.arrayBuffer());
      const mime = sniffMime(arr, ct);
      if (!mime) return null;
      return { buf: arr, mime };
    } catch {
      return null;
    }
  };

  try {
    let cleanUrl = String(rawUrl).trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      cleanUrl = decodeURIComponent(cleanUrl);
    }

    // 1. WordPress Photon CDN (fast, converts octet-stream to image/jpeg/png, works globally)
    const wpUrl = `https://i0.wp.com/${cleanUrl.replace(/^https?:\/\//, "")}`;
    let result = await tryLoadBuffer(wpUrl);

    // 2. Direct DoH fetch fallback
    if (!result) {
      try {
        const { fetchWithDoH } = await import("./_lib/dohAgent.js");
        const dr = await fetchWithDoH(cleanUrl, {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0 Safari/537.36",
            Referer: "https://oreno3d.com/",
          },
          timeout: 8000,
        });
        if (dr.ok) {
          const arr = Buffer.from(await dr.arrayBuffer());
          const mime = sniffMime(arr, dr.headers.get("content-type") || "");
          if (mime) result = { buf: arr, mime };
        }
      } catch {}
    }

    // 3. ZenRows fallback (handles Vercel datacenter Cloudflare blocks)
    if (!result) {
      const zenUrl = buildZenRowsUrl(cleanUrl);
      result = await tryLoadBuffer(zenUrl);
    }

    if (!result) {
      return res.status(502).send("Thumbnail fetch failed");
    }

    res.setHeader("Content-Type", result.mime);
    res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=86400");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.send(result.buf);
  } catch (err) {
    console.error("[Oreno3d Image Proxy Error]", err.message);
    res.status(500).send("Image proxy error");
  }
});

// ── Unified Oreno3D Listing (DoH-backed) ────────────────────────
app.get("/api/oreno3d/list", async (req, res) => {
  try {
    const {
      page = 1,
      sort = "hot",
      search = "",
      q = "",
      tag = "",
      character = "",
      origin = "",
    } = req.query;
    const { scrapeOreno3dList } = await import("./_lib/scraperOreno3d.js");
    const data = await scrapeOreno3dList({
      page: parseInt(page, 10) || 1,
      sort,
      search: search || q,
      tag,
      character,
      origin,
    });
    res.json(data);
  } catch (err) {
    console.error("[Oreno3d] List error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── Gallery (latest/sort) ─────────────────────────────────────────
app.get("/api/oreno3d/latest", async (req, res) => {
  try {
    const { page = 1, sort = "latest" } = req.query;
    const { scrapeOreno3dList } = await import("./_lib/scraperOreno3d.js");
    const mappedSort = sort === "popular" || sort === "ranking" ? "popularity" : sort;
    const data = await scrapeOreno3dList({
      page: parseInt(page, 10) || 1,
      sort: mappedSort,
    });
    res.json(data.videos);
  } catch (err) {
    console.error("[Oreno3d] Latest error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── Search ────────────────────────────────────────────────────────
app.get("/api/oreno3d/search", async (req, res) => {
  const { q, keyword, page = 1 } = req.query;
  const term = q || keyword || "";
  if (!term) return res.status(400).json({ error: "Query required" });

  try {
    const { scrapeOreno3dList } = await import("./_lib/scraperOreno3d.js");
    const data = await scrapeOreno3dList({
      page: parseInt(page, 10) || 1,
      search: term,
    });
    res.json(data.videos);
  } catch (err) {
    console.error("[Oreno3d] Search error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── Detail (from Oreno3d page HTML) ─────────────────────────────
app.get("/api/oreno3d/detail", async (req, res) => {
  const { id } = req.query;
  if (!id) return res.status(400).json({ error: "ID required" });

  try {
    const { scrapeOreno3dDetail } = await import("./_lib/scraperOreno3d.js");
    const data = await scrapeOreno3dDetail(id);
    res.json(data);
  } catch (err) {
    console.error("[Oreno3d] Detail error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

const resolveIwaraStreamsFromInfo = async (info) => {
  const fileUrl = info?.fileUrl;
  if (!fileUrl) return { rawVideoUrls: [], debugInfo: ["No fileUrl on video"] };

  const fileId = info.file?.id || "";
  const fullUrl = toHttpsUrl(fileUrl);
  const parsedUrl = new URL(fullUrl);
  const expires = parsedUrl.searchParams.get("expires") || "";

  const xVersion = createHash("sha1")
    .update(`${fileId}_${expires}_5nFp9kmbNnHdAFhaqMvt`)
    .digest("hex");

  let sourcesData = null;
  const streamHeaders = { "X-Version": xVersion, "User-Agent": "Mozilla/5.0" };
  const debugInfo = [];

  try {
    debugInfo.push(`Trying iwaraFetch: ${fullUrl}`);
    sourcesData = await iwaraFetch(fullUrl, streamHeaders);
  } catch (e) {
    debugInfo.push(`iwaraFetch failed: ${e.message}`);
  }

  const rawVideoUrls = [];
  if (Array.isArray(sourcesData)) {
    const qualityOrder = { Source: 0, "720": 1, "540": 2, "360": 3 };
    const sorted = [...sourcesData].sort(
      (a, b) => (qualityOrder[a.name] ?? 99) - (qualityOrder[b.name] ?? 99)
    );
    for (const src of sorted) {
      const viewUrl = toHttpsUrl(src.src?.view || src.src?.download);
      const downloadUrl = toHttpsUrl(src.src?.download || src.src?.view);
      if (viewUrl) {
        rawVideoUrls.push({
          url: viewUrl,
          downloadUrl,
          referer: "https://www.iwara.tv/",
          quality: src.name || "Unknown",
        });
      }
    }
  }
  return { rawVideoUrls, debugInfo };
};

// ── Stream (signed video URLs from Iwara or Oreno3d fallback) ────
app.get("/api/oreno3d/stream", async (req, res) => {
  const { iwaraId } = req.query;
  if (!iwaraId) return res.status(400).json({ error: "iwaraId required" });

  try {
    console.log(`[Iwara Stream] Fetching for: ${iwaraId}`);
    let info = null;
    try {
      info = await iwaraFetch(`${IWARA_API}/video/${encodeURIComponent(iwaraId)}`);
    } catch (e) {
      if (e.message.includes("404")) {
        console.warn("[Iwara Stream] Video deleted (404 Not Found) for:", iwaraId);
        return res.json({ rawVideoUrls: [], notFound: true });
      }
      console.warn("[Iwara Stream] Fast fetch failed/blocked by Cloudflare, returning empty sources:", e.message);
      return res.json({ rawVideoUrls: [], cloudflareBlocked: true });
    }

    const { rawVideoUrls, debugInfo } = await resolveIwaraStreamsFromInfo(info);
    console.log(`[Iwara Stream] Got ${rawVideoUrls.length} sources`);
    res.json({ rawVideoUrls, debug: debugInfo });
  } catch (err) {
    console.error("[Iwara Stream] Error:", err.message);
    res.status(200).json({ error: err.message, rawVideoUrls: [] });
  }
});

// ==========================================
// IWARA.TV VIDEO ROUTES
// ==========================================
app.get("/api/iwara/list", async (req, res) => {
  try {
    const pageNum = Math.max(1, parseInt(req.query.page, 10) || 1);
    const sortKey = String(req.query.sort || "trending").toLowerCase();
    const rating = String(req.query.rating || "all").toLowerCase();
    const search = String(req.query.search || req.query.q || "").trim();
    const tag = String(req.query.tag || "").trim();

    const cacheKey = `${pageNum}|${sortKey}|${rating}|${search}|${tag}`;
    const hit = IWARA_LIST_CACHE.get(cacheKey);
    if (hit && Date.now() - hit.ts < IWARA_CACHE_TTL_MS) {
      return res.json(hit.data);
    }

    const page0 = pageNum - 1;
    let targetUrl;
    if (search) {
      targetUrl = `${IWARA_API}/search?type=video&page=${page0}&query=${encodeURIComponent(search)}`;
    } else {
      const apiSort = IWARA_SORT[sortKey] || "trending";
      const params = new URLSearchParams({
        page: String(page0),
        limit: "24",
        sort: apiSort,
      });
      if (rating === "general" || rating === "ecchi") {
        params.set("rating", rating);
      }
      if (tag) {
        params.set("tags", tag);
      }
      targetUrl = `${IWARA_API}/videos?${params.toString()}`;
    }

    const raw = await iwaraFetch(targetUrl);
    const results = Array.isArray(raw?.results) ? raw.results : [];
    const videos = filterBlockedItems(results.map(normalizeIwaraVideo));
    const limit = Number(raw?.limit) || 24;
    const total = Number(raw?.count) || videos.length;
    const totalPages = Math.max(pageNum, Math.ceil(total / limit) || 1);
    const hasMore = page0 * limit + results.length < total;

    const payload = { videos, page: pageNum, totalPages, hasMore, total };
    IWARA_LIST_CACHE.set(cacheKey, { ts: Date.now(), data: payload });
    if (IWARA_LIST_CACHE.size > 100) {
      const oldestKey = IWARA_LIST_CACHE.keys().next().value;
      IWARA_LIST_CACHE.delete(oldestKey);
    }

    res.json(payload);
  } catch (err) {
    console.error("[Iwara] List error:", err.message);
    res.status(502).json({ error: err.message || "Gagal memuat daftar video Iwara" });
  }
});

app.get("/api/iwara/detail", async (req, res) => {
  const id = String(req.query.id || "").trim();
  if (!id) return res.status(400).json({ error: "Video ID required" });

  try {
    const hit = IWARA_DETAIL_CACHE.get(id);
    if (hit && Date.now() - hit.ts < IWARA_CACHE_TTL_MS) {
      return res.json(hit.data);
    }

    const info = await iwaraFetch(`${IWARA_API}/video/${encodeURIComponent(id)}`);
    if (!info?.id) {
      return res.status(404).json({ error: "Video Iwara tidak ditemukan" });
    }

    const base = normalizeIwaraVideo(info);
    const [streamResult, relatedRaw] = await Promise.all([
      resolveIwaraStreamsFromInfo(info).catch(() => ({ rawVideoUrls: [] })),
      iwaraFetch(`${IWARA_API}/video/${encodeURIComponent(id)}/related`).catch(() => null),
    ]);

    const relatedItems = Array.isArray(relatedRaw?.results)
      ? filterBlockedItems(relatedRaw.results.map(normalizeIwaraVideo)).slice(0, 12)
      : [];

    const avatarUrl = info.user?.avatar?.id
      ? proxyIwaraImg(`${IWARA_IMG}/image/avatar/${info.user.avatar.id}/${info.user.avatar.name || `${info.user.avatar.id}.jpg`}`)
      : null;

    const payload = {
      ...base,
      description: info.body || "",
      authorAvatar: avatarUrl,
      rawVideoUrls: streamResult.rawVideoUrls || [],
      privateVideo: Boolean(info.private),
      related: relatedItems,
    };

    IWARA_DETAIL_CACHE.set(id, { ts: Date.now(), data: payload });
    if (IWARA_DETAIL_CACHE.size > 100) {
      const oldestKey = IWARA_DETAIL_CACHE.keys().next().value;
      IWARA_DETAIL_CACHE.delete(oldestKey);
    }

    res.json(payload);
  } catch (err) {
    console.error("[Iwara] Detail error:", err.message);
    const status = err.message?.includes("404") ? 404 : 502;
    res.status(status).json({ error: err.message || "Gagal memuat detail video Iwara" });
  }
});

// ==========================================
// ==========================================
// JAV.GURU ROUTES (REPLACING HANIME.TV)
// ==========================================

async function resolveJavGuruSearcho(searchoUrl, referer) {
  try {
    const res = await fetch(searchoUrl, {
      headers: { "User-Agent": getRandomUA(), "Referer": referer || "https://jav.guru/" }
    });
    const html = await res.text();
    const $ = cheerio.load(html);
    
    let cid = "", rtype = "x", keys = [];
    $("script").each((i, el) => {
      const text = $(el).html() || "";
      if (text.includes("window.cfg")) {
        const cidM = text.match(/cid:\s*'([^']+)'/);
        if (cidM) cid = cidM[1];
        const rtypeM = text.match(/rtype:\s*'([^']+)'/);
        if (rtypeM) rtype = rtypeM[1];
        const keysM = text.match(/keys:\s*\[([^\]]+)\]/);
        if (keysM) {
          keys = keysM[1].split(",").map(k => k.trim().replace(/['"]/g, ""));
        }
      }
    });

    if (!cid || keys.length === 0) return null;
    const cEl = $("#" + cid);
    if (cEl.length === 0) return null;

    const p1 = cEl.attr(keys[0]) || "";
    const p2 = cEl.attr(keys[1]) || "";
    const p3 = cEl.attr(keys[2]) || "";
    const fullToken = p1 + p2 + p3;
    if (!fullToken) return null;

    const revToken = fullToken.split("").reverse().join("");
    const realSrc = `https://jav.guru/searcho/?${rtype}r=${revToken}`;

    const rRes = await fetch(realSrc, {
      redirect: "manual",
      headers: { "User-Agent": getRandomUA(), "Referer": searchoUrl }
    });
    return rRes.headers.get("location") || null;
  } catch (e) {
    return null;
  }
}

// Trending/Latest
// ── FAST FETCH helper (no proxy fallback, suited for Vercel 10s limit) ──────
const fastFetch = async (url, headers = {}) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': getRandomUA(), ...headers },
      agent: sslAgent,
      signal: controller.signal,
    });
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
};

app.get("/api/hanime/trending", async (req, res) => {
  const { page = 0 } = req.query;
  const pageNum = parseInt(page) || 0;
  const url = pageNum === 0 ? "https://jav.guru/" : `https://jav.guru/page/${pageNum + 1}/`;
  
  try {
    const html = await fastFetch(url);
    const $ = cheerio.load(html);
    const videos = [];
    
    $(".imgg, article, .post").each((i, el) => {
      const a = $(el).find("a").first();
      const img = $(el).find("img").first();
      const title = a.attr("title") || img.attr("alt") || $(el).text().trim();
      const href = a.attr("href");
      const src = img.attr("src") || img.attr("data-src") || img.attr("data-lazy-src");
      if (title && href && href.includes("jav.guru") && !videos.some(v => v.href === href)) {
        const slug = Buffer.from(href).toString("base64url");
        videos.push({
          id: slug,
          slug: slug,
          name: title,
          poster_url: src,
          cover_url: src,
          views: 0,
          href
        });
      }
    });
    
    const safeVideos = filterBlockedItems(videos);
    res.json({ hits: safeVideos, hentai_videos: safeVideos, videos: safeVideos, page: pageNum });
  } catch (error) {
    console.error("[JavGuru Trending Error]", error);
    res.status(500).json({ error: error.message, hentai_videos: [], hits: [] });
  }
});

// Search
app.get("/api/hanime/search", async (req, res) => {
  const { q = "", page = 0 } = req.query;
  const pageNum = parseInt(page) || 0;
  const url = pageNum === 0
    ? `https://jav.guru/?s=${encodeURIComponent(q)}`
    : `https://jav.guru/page/${pageNum + 1}/?s=${encodeURIComponent(q)}`;
  
  try {
    const html = await fastFetch(url);
    const $ = cheerio.load(html);
    const videos = [];
    
    $(".imgg, article, .post, .inside-article").each((i, el) => {
      const a = $(el).find("a").first();
      const img = $(el).find("img").first();
      const title = a.attr("title") || img.attr("alt") || $(el).find("h2, h3").text().trim();
      const href = a.attr("href");
      const src = img.attr("src") || img.attr("data-src") || img.attr("data-lazy-src");
      if (title && href && href.includes("jav.guru") && !videos.some(v => v.href === href)) {
        const slug = Buffer.from(href).toString("base64url");
        videos.push({
          id: slug,
          slug: slug,
          name: title,
          poster_url: src,
          cover_url: src,
          views: 0,
          href
        });
      }
    });
    
    const safeVideos = filterBlockedItems(videos);
    res.json({ hits: safeVideos, hentai_videos: safeVideos, videos: safeVideos, page: pageNum });
  } catch (error) {
    console.error("[JavGuru Search Error]", error);
    res.status(500).json({ error: error.message, hentai_videos: [], hits: [] });
  }
});

// Video Detail & Manifest
app.get("/api/hanime/video", async (req, res) => {
  const { id } = req.query;
  if (!id) return res.status(400).json({ error: "Missing ID" });

  try {
    const url = id.startsWith("http") ? id : Buffer.from(id, "base64url").toString("utf8");
    console.log(`[JavGuru] Fetching Detail: ${url}`);
    
    const response = await fetch(url, {
      headers: { "User-Agent": getRandomUA() }
    });
    const html = await response.text();
    const $ = cheerio.load(html);
    
    const title = $("h1").first().text().trim() || $("title").text().trim();
    const cover = $(".large-screenshot img").attr("src") || $(".imgg img").attr("src") || "";
    
    const $desc = $(".entry-content, .inside-article").clone();
    $desc.find("script, iframe, .wp-btn-iframe, .sharedaddy, .similars").remove();
    const description = $desc.html() || "";

    const scriptContent = $("#wp-btn-iframe-js-extra").html() || "";
    const regex = /var\s+([a-zA-Z0-9_]+)\s*=\s*(\{.*?\});/g;
    let match;
    const serverTasks = [];
    
    while ((match = regex.exec(scriptContent)) !== null) {
      try {
        const obj = JSON.parse(match[2]);
        if (obj && obj.iframe_url) {
          const decodedUrl = Buffer.from(obj.iframe_url, "base64").toString("utf8");
          serverTasks.push(
            resolveJavGuruSearcho(decodedUrl, url).then(realUrl => {
              if (realUrl) {
                return {
                  name: obj.btn_title || "Server",
                  url: realUrl,
                  quality: "HD",
                  isIframe: true
                };
              }
              return null;
            })
          );
        }
      } catch (e) {}
    }

    const resolvedServers = (await Promise.all(serverTasks)).filter(Boolean);
    const servers = resolvedServers.map((s, idx) => ({
      name: `Server ${idx + 1} (${tryParseHost(s.url)})`,
      streams: [{
        url: s.url,
        height: 1080,
        quality: `Server ${idx + 1} (${tryParseHost(s.url)})`,
        referer: "https://jav.guru/"
      }]
    }));

    function tryParseHost(u) {
      try { return new URL(u).hostname.replace("www.", ""); } catch { return "Stream"; }
    }

    res.json({
      hentai_video: {
        id: id,
        name: title,
        description: description,
        poster_url: cover,
        cover_url: cover,
        released_at: new Date().toISOString()
      },
      videos_manifest: {
        servers: servers
      }
    });
  } catch (error) {
    console.error("[JavGuru Detail Error]", error.message);
    res.status(500).json({ error: error.message });
  }
});

// Proxy Embed untuk mengatasi "Video embed restricted for this domain"
app.get("/api/embed", async (req, res) => {
  const { url, referer } = req.query;
  if (!url) return res.status(400).send("Missing URL");

  try {
    const targetUrl = new URL(url);
    const refHeader = referer || targetUrl.origin + "/";
    const html = await fetchWithFallback(url, {
      "User-Agent": getRandomUA(),
      "Referer": refHeader,
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
    });
    const baseTag = `<base href="${targetUrl.origin}/" />`;
    let modHtml = html;
    if (modHtml.includes("<head>")) {
      modHtml = modHtml.replace("<head>", `<head>\n  ${baseTag}`);
    } else if (modHtml.includes("<HEAD>")) {
      modHtml = modHtml.replace("<HEAD>", `<HEAD>\n  ${baseTag}`);
    } else {
      modHtml = `${baseTag}\n${modHtml}`;
    }

    res.removeHeader("x-frame-options");
    res.removeHeader("content-security-policy");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(modHtml);
  } catch (error) {
    console.error("[Embed Proxy Error]", error.message);
    res.status(500).send(`Error loading embed: ${error.message}`);
  }
});

// ==========================================
// CAVPORN SCRAPER (cav103.com)
// ==========================================

const parseCavPornVideos = (html) => {
  const $ = cheerio.load(html);
  const videos = [];

  // Strategy: find all elements that contain video links with thumbnails
  // The site uses .thumb-overlay or .img-holder wrapping the thumb
  // Look for container divs that hold both image + video link

  // Approach 1: Find all video link anchors
  $("a").each((i, el) => {
    const $el = $(el);
    const href = $el.attr("href") || "";

    // Match video links: /video/<id>/<slug>/
    const videoMatch = /\/video\/(\d+)\/([^/]+)\/?/.exec(href);
    if (!videoMatch) return;

    const id = videoMatch[1];
    const slug = videoMatch[2];

    // Skip if already found (duplicates from navigation)
    if (videos.find((v) => v.id === id)) return;

    // Extract thumbnail from multiple sources
    let thumbnail = "";

    // Try: img within the link
    const img = $el.find("img");
    if (img.length) {
      thumbnail =
        img.attr("data-src") ||
        img.attr("data-original") ||
        img.attr("data-thumb_url") ||
        img.attr("src") ||
        "";
    }

    // Try: parent container's img (sometimes thumb is sibling)
    if (!thumbnail) {
      const parent = $el.closest(
        ".video-item, .thumb-item, .item, .list-item, div",
      );
      if (parent.length) {
        const parentImg = parent.find("img").first();
        if (parentImg.length) {
          thumbnail =
            parentImg.attr("data-src") ||
            parentImg.attr("data-original") ||
            parentImg.attr("data-thumb_url") ||
            parentImg.attr("src") ||
            "";
        }
      }
    }

    // Try: data-preview attribute on the link itself
    if (!thumbnail) {
      thumbnail = $el.attr("data-preview") || $el.attr("data-src") || "";
    }

    // Try: style background-image
    if (!thumbnail) {
      const style = $el.attr("style") || "";
      const bgMatch = /url\(["']?([^"')]+)["']?\)/.exec(style);
      if (bgMatch) thumbnail = bgMatch[1];
    }

    // Clean up thumbnail URL
    if (thumbnail && !thumbnail.startsWith("http")) {
      thumbnail = CAVPORN_BASE + thumbnail;
    }
    // Filter out placeholder/lazy images
    if (
      thumbnail &&
      (thumbnail.includes("data:image") ||
        thumbnail.includes("blank.gif") ||
        thumbnail.includes("spacer"))
    ) {
      thumbnail = "";
    }

    // Extract title
    let title = "";
    const allText = $el.text().trim();
    const textParts = allText
      .split(/\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    // Filter out common non-title text (HD, duration, percentage)
    for (const part of textParts) {
      if (part === "HD" || part === "NEW") continue;
      if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(part)) continue; // duration
      if (/^\d+%$/.test(part)) continue; // rating
      if (/^\d+(\.\d+)?[KkMm]?$/.test(part)) continue; // views
      if (/^\d+[小时天周月年]/.test(part)) continue; // time ago
      if (/^\d+分钟前$/.test(part)) continue; // minutes ago
      if (part.length > 3) {
        title = part;
        break;
      }
    }

    // Extract duration
    let duration = "";
    const durationMatch = /(\d{1,2}:\d{2}(?::\d{2})?)/.exec(allText);
    if (durationMatch) duration = durationMatch[1];

    // Extract rating
    let rating = "";
    const ratingMatch = /(\d+)%/.exec(allText);
    if (ratingMatch) rating = ratingMatch[1] + "%";

    // Extract views - last number in text (like "78K", "143", "2.5K")
    let views = "";
    const allParts = allText.replace(/\s+/g, " ").trim();
    const viewsMatches = allParts.match(/(\d+(?:\.\d+)?[KkMm]?)\s*$/);
    if (viewsMatches) views = viewsMatches[1];

    // Only add if we have a valid title
    if (title && title.length > 3) {
      videos.push({
        id,
        slug,
        title,
        thumbnail: thumbnail
          ? `/api/proxy/image?url=${encodeURIComponent(thumbnail)}`
          : null,
        duration,
        rating,
        views,
        url: href.startsWith("http") ? href : `${CAVPORN_BASE}${href}`,
      });
    }
  });

  return videos;
};

// Latest Videos
app.get("/api/cavporn/latest", async (req, res) => {
  const page = parseInt(req.query.page) || 1;

  // Try full page first (has proper thumbnails), then async as fallback
  const fullPageUrl =
    page > 1
      ? `${CAVPORN_BASE}/newvideo/${page}/`
      : `${CAVPORN_BASE}/newvideo/`;
  const asyncUrl = `${CAVPORN_BASE}/newvideo/?mode=async&function=get_block&block_id=list_videos_latest_videos_list&sort_by=post_date&from=${page}`;

  try {
    console.log(`[CavPorn] Fetching latest page ${page}`);
    const html = await fastFetch(fullPageUrl, { Referer: CAVPORN_BASE + "/", "Accept-Language": "en-US,en;q=0.9" });
    let videos = parseCavPornVideos(html);
    videos = filterBlockedItems(videos);
    console.log(`[CavPorn] Found ${videos.length} videos`);
    res.json(videos);
  } catch (error) {
    console.error("[CavPorn] Latest Error:", error.message);
    res.status(500).json({ error: "Failed to fetch CavPorn latest videos" });
  }
});

// Search Videos
app.get("/api/cavporn/search", async (req, res) => {
  const { q, page = 1 } = req.query;
  if (!q) return res.json([]);

  const url = `${CAVPORN_BASE}/search/${encodeURIComponent(q)}/?mode=async&function=get_block&block_id=list_videos_videos_list_search_result&q=${encodeURIComponent(q)}&from=${page}`;

  try {
    console.log(`[CavPorn] Searching "${q}" page ${page}`);
    const html = await fastFetch(url, { Referer: CAVPORN_BASE + "/" });

    let videos = parseCavPornVideos(html);
    videos = filterBlockedItems(videos);
    console.log(`[CavPorn] Search "${q}" found ${videos.length} results`);
    res.json(videos);
  } catch (error) {
    console.error("[CavPorn] Search Error:", error.message);
    res.status(500).json({ error: "Failed to search CavPorn" });
  }
});

// Categories List
app.get("/api/cavporn/categories", async (req, res) => {
  const url = `${CAVPORN_BASE}/categories/`;

  try {
    console.log("[CavPorn] Fetching categories");
    const html = await fastFetch(url, { Referer: CAVPORN_BASE + "/" });

    const $ = cheerio.load(html);
    const categories = [];

    $("a").each((i, el) => {
      const href = $(el).attr("href") || "";
      const catMatch = /\/categories\/([^/]+)\/?/.exec(href);
      if (!catMatch) return;

      const hash = catMatch[1];
      if (categories.find((c) => c.hash === hash)) return;

      // Extract name from the link text
      const textParts = $(el)
        .text()
        .trim()
        .split(/\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      let name = textParts[0] || "";
      let count = "";

      // Try to find video count (like "58322视频" or "视频" in text)
      const countMatch = /(\d+)\s*视频/.exec($(el).text());
      if (countMatch) count = countMatch[1];

      // Clean up name: remove "无头像" prefix
      name = name.replace(/^无头像\s*/, "").trim();

      if (name && name !== "相册" && name.length > 0) {
        categories.push({
          hash,
          name,
          count: count || "0",
          url: href.startsWith("http") ? href : `${CAVPORN_BASE}${href}`,
        });
      }
    });

    const safeCategories = filterBlockedTags(categories);
    console.log(`[CavPorn] Found ${safeCategories.length} categories`);
    res.json(safeCategories);
  } catch (error) {
    console.error("[CavPorn] Categories Error:", error.message);
    res.status(500).json({ error: "Failed to fetch categories" });
  }
});

// Category Videos
app.get("/api/cavporn/category", async (req, res) => {
  const { hash, page = 1 } = req.query;
  if (!hash) return res.status(400).json({ error: "Missing category hash" });

  const url = `${CAVPORN_BASE}/categories/${hash}/?mode=async&function=get_block&block_id=list_videos_common_videos_list&sort_by=post_date&from=${page}`;

  try {
    console.log(`[CavPorn] Fetching category ${hash} page ${page}`);
    const html = await fetchWithFallback(url, {
      "User-Agent": getRandomUA(),
      Referer: `${CAVPORN_BASE}/categories/${hash}/`,
    });

    let videos = parseCavPornVideos(html);
    videos = filterBlockedItems(videos);
    console.log(`[CavPorn] Category ${hash} found ${videos.length} videos`);
    res.json(videos);
  } catch (error) {
    console.error("[CavPorn] Category Error:", error.message);
    res.status(500).json({ error: "Failed to fetch category videos" });
  }
});

// Tags List
app.get("/api/cavporn/tags", async (req, res) => {
  const url = `${CAVPORN_BASE}/categories/`;

  try {
    console.log("[CavPorn] Fetching tags");
    const html = await fetchWithFallback(url, {
      "User-Agent": getRandomUA(),
      Referer: CAVPORN_BASE + "/",
    });

    const $ = cheerio.load(html);
    const tags = [];

    $("a").each((i, el) => {
      const href = $(el).attr("href") || "";
      const tagMatch = /\/tags\/([^/]+)\/?/.exec(href);
      if (!tagMatch) return;

      const hash = tagMatch[1];
      if (tags.find((t) => t.hash === hash)) return;

      const name = $(el).text().trim();
      if (name) {
        tags.push({
          hash,
          name,
          url: href.startsWith("http") ? href : `${CAVPORN_BASE}${href}`,
        });
      }
    });

    const safeTags = filterBlockedTags(tags);
    console.log(`[CavPorn] Found ${safeTags.length} tags`);
    res.json(safeTags);
  } catch (error) {
    console.error("[CavPorn] Tags Error:", error.message);
    res.status(500).json({ error: "Failed to fetch tags" });
  }
});

// Video Detail
app.get("/api/cavporn/detail", async (req, res) => {
  const { id, slug } = req.query;
  if (!id) return res.status(400).json({ error: "Missing video ID" });

  const videoSlug = slug || "";
  const url = `${CAVPORN_BASE}/video/${id}/${videoSlug}/`;

  try {
    console.log(`[CavPorn] Fetching detail: ${url}`);
    const html = await fetchWithFallback(url, {
      "User-Agent": getRandomUA(),
      Referer: CAVPORN_BASE + "/",
      "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
    });

    const $ = cheerio.load(html);

    // Title
    const title = $("h1").first().text().trim() || `Video ${id}`;

    // Extract video source from various patterns (KVS CMS site)
    let videoSrc = "";
    const allScripts = $("script")
      .map((i, el) => $(el).html())
      .get()
      .join("\n");

    // Strategy 1: Look for video tag source
    $("video source").each((i, el) => {
      const src = $(el).attr("src");
      if (src && !videoSrc) videoSrc = src;
    });

    // Strategy 2: KVS flashvars - video_url pattern
    if (!videoSrc) {
      const patterns = [
        /video_url\s*[:=]\s*['"]([^'"]+)['"]/,
        /video_alt_url\s*[:=]\s*['"]([^'"]+)['"]/,
        /video_url\s*[:=]\s*['"]([^'"]+\.m3u8[^'"]*)['"]/,
        /video_url\s*[:=]\s*['"]([^'"]+\.mp4[^'"]*)['"]/,
      ];
      for (const pattern of patterns) {
        const match = pattern.exec(allScripts);
        if (match && match[1]) {
          videoSrc = match[1];
          break;
        }
      }
    }

    // Strategy 3: kt_player function call
    if (!videoSrc) {
      const ktMatch = /kt_player\s*\([^,]*,\s*[^,]*,\s*\{([^}]+)\}/.exec(
        allScripts,
      );
      if (ktMatch) {
        const flashvarsStr = ktMatch[1];
        const urlMatch = /video_url\s*:\s*['"]([^'"]+)['"]/.exec(flashvarsStr);
        if (urlMatch) videoSrc = urlMatch[1];
      }
    }

    // Strategy 4: file: pattern (common in JW Player setups)
    if (!videoSrc) {
      const fileMatch = /file\s*:\s*['"]([^'"]+\.(?:m3u8|mp4)[^'"]*)['"]/i.exec(
        allScripts,
      );
      if (fileMatch) videoSrc = fileMatch[1];
    }

    // Strategy 5: sources array pattern
    if (!videoSrc) {
      const sourcesMatch =
        /sources\s*[:=]\s*\[\s*\{[^}]*(?:src|file|url)\s*:\s*['"]([^'"]+)['"]/i.exec(
          allScripts,
        );
      if (sourcesMatch) videoSrc = sourcesMatch[1];
    }

    // Strategy 6: Direct URL in any script (m3u8/mp4)
    if (!videoSrc) {
      const directMatch =
        /['"]((https?:\/\/[^'"]+\.(?:m3u8|mp4))[^'"]*)['"]/i.exec(allScripts);
      if (directMatch) videoSrc = directMatch[1];
    }

    // Strategy 7: Look in meta tags and data attributes
    if (!videoSrc) {
      const ogVideo =
        $('meta[property="og:video"]').attr("content") ||
        $('meta[property="og:video:url"]').attr("content") ||
        $('meta[name="twitter:player:stream"]').attr("content");
      if (ogVideo) videoSrc = ogVideo;
    }

    // Strategy 8: Look for function_format_number patterns (KVS license decoding)
    if (!videoSrc) {
      // KVS encodes URLs with license_code; try to find the raw URL
      const rawUrlMatch =
        /(?:video_url|rnd)\s*[:=]\s*['"]([A-Za-z0-9+/=]+)['"]/i.exec(
          allScripts,
        );
      if (rawUrlMatch) {
        // This might be base64 encoded
        try {
          const decoded = Buffer.from(rawUrlMatch[1], "base64").toString(
            "utf-8",
          );
          if (
            decoded.includes("http") ||
            decoded.includes(".m3u8") ||
            decoded.includes(".mp4")
          ) {
            videoSrc = decoded;
          }
        } catch (_e) {
          // Not base64, ignore
        }
      }
    }

    console.log(
      `[CavPorn] Video source extraction result: ${videoSrc ? videoSrc.substring(0, 100) + "..." : "NOT FOUND"}`,
    );
    console.log(
      `[CavPorn] Script content patterns found: ${allScripts.includes("video_url") ? "video_url " : ""}${allScripts.includes("kt_player") ? "kt_player " : ""}${allScripts.includes("flashvars") ? "flashvars " : ""}${allScripts.includes("m3u8") ? "m3u8 " : ""}${allScripts.includes(".mp4") ? "mp4 " : ""}`,
    );

    // Proxy the video URL if found
    let proxiedVideoSrc = "";
    if (videoSrc) {
      if (!videoSrc.startsWith("http")) {
        videoSrc = CAVPORN_BASE + videoSrc;
      }
      proxiedVideoSrc = `/api/proxy?url=${encodeURIComponent(videoSrc)}&referer=${encodeURIComponent(CAVPORN_BASE + "/")}`;
    }

    // Build embed URL as fallback (KVS sites have /embed/<id>/ endpoint)
    const embedUrl = `${CAVPORN_BASE}/embed/${id}/`;

    // Extract tags
    const tags = [];
    $("a").each((i, el) => {
      const href = $(el).attr("href") || "";
      if (href.includes("/tags/")) {
        const tagMatch = /\/tags\/([^/]+)\/?/.exec(href);
        if (tagMatch) {
          tags.push({
            hash: tagMatch[1],
            name: $(el).text().trim(),
          });
        }
      }
    });

    // Extract category
    let category = "";
    $("a").each((i, el) => {
      const href = $(el).attr("href") || "";
      if (href.includes("/categories/")) {
        const catMatch = /\/categories\/([^/]+)\/?/.exec(href);
        if (catMatch && !category) {
          category = $(el).text().trim();
        }
      }
    });

    // Extract related videos
    const relatedVideos = [];
    // Related are typically in the same page as links
    $("a").each((i, el) => {
      const href = $(el).attr("href") || "";
      const videoMatch = /\/video\/(\d+)\/([^/]+)\/?/.exec(href);
      if (!videoMatch) return;

      const relId = videoMatch[1];
      const relSlug = videoMatch[2];

      // Skip the current video
      if (relId === id) return;
      if (relatedVideos.find((v) => v.id === relId)) return;
      if (relatedVideos.length >= 12) return;

      const img = $(el).find("img");
      let thumb =
        img.attr("data-src") ||
        img.attr("data-original") ||
        img.attr("data-thumb_url") ||
        img.attr("src") ||
        "";

      // Fallback: check style background-image on parent or itself
      if (!thumb) {
        const style =
          $(el).find(".img").attr("style") || $(el).attr("style") || "";
        const bgMatch = /url\(['"]?([^'"]+)['"]?\)/.exec(style);
        if (bgMatch) thumb = bgMatch[1];
      }

      const textParts = $(el)
        .text()
        .trim()
        .split(/\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      let relTitle = textParts[0] || "";

      let relDuration = "";
      const durMatch = /(\d{1,2}:\d{2}(?::\d{2})?)/.exec($(el).text());
      if (durMatch) relDuration = durMatch[1];

      if (relTitle && relTitle.length > 3) {
        relatedVideos.push({
          id: relId,
          slug: relSlug,
          title: relTitle,
          thumbnail: thumb
            ? `/api/proxy/image?url=${encodeURIComponent(thumb.startsWith("http") ? thumb : CAVPORN_BASE + thumb)}&referer=${encodeURIComponent(CAVPORN_BASE + "/")}`
            : null,
          duration: relDuration,
        });
      }
    });

    // Download link
    const downloadUrl = `${CAVPORN_BASE}/download.php?id=${id}`;

    res.json({
      id,
      slug: videoSlug,
      title,
      videoSrc: proxiedVideoSrc,
      rawVideoSrc: videoSrc,
      embedUrl,
      tags: filterBlockedTags(tags),
      category,
      relatedVideos: filterBlockedItems(relatedVideos),
      downloadUrl,
      originalUrl: url,
    });
  } catch (error) {
    console.error("[CavPorn] Detail Error:", error.message);
    res.status(500).json({ error: "Failed to fetch video detail" });
  }
});

// CavPorn Video Player - HLS.js player with backend proxy
// Accepts a direct video URL (extracted by /api/cavporn/detail)
app.get("/api/cavporn/player", (req, res) => {
  const { url } = req.query;
  if (!url) return res.status(400).send("Missing video URL");

  console.log(`[CavPorn Player] Playing: ${url.substring(0, 80)}...`);

  const baseUrl = url.substring(0, url.lastIndexOf("/") + 1);
  const referer = CAVPORN_BASE + "/";
  const isHLS = url.includes(".m3u8");

  const playerHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <style>
    *{margin:0;padding:0;box-sizing:border-box}
    body{background:#000;overflow:hidden;width:100vw;height:100vh;display:flex;align-items:center;justify-content:center}
    video{width:100%;height:100%;object-fit:contain}
    .loading{color:#fff;font-family:sans-serif;position:absolute;top:50%;left:50%;transform:translate(-50%,-50%)}
  </style>
  ${isHLS ? '<script src="/api/proxy?url=' + encodeURIComponent("https://cdn.jsdelivr.net/npm/hls.js@1.5.7/dist/hls.min.js") + '"><\\/script>' : ""}
</head>
<body>
  <div class="loading" id="loader">Loading video...</div>
  <video id="player" controls autoplay playsinline></video>
  <script>
    var rawUrl = decodeURIComponent("${encodeURIComponent(url)}");
    var baseUrl = decodeURIComponent("${encodeURIComponent(baseUrl)}");
    var referer = decodeURIComponent("${encodeURIComponent(referer)}");
    var video = document.getElementById("player");
    var loader = document.getElementById("loader");

    function proxyUrl(u) {
      var abs = u;
      if (!u.startsWith("http")) {
        abs = u.startsWith("/") ? "${CAVPORN_BASE}" + u : baseUrl + u;
      }
      return "/api/proxy?url=" + encodeURIComponent(abs) + "&referer=" + encodeURIComponent(referer);
    }

    function hideLoader() { loader.style.display = "none"; }
    video.addEventListener("playing", hideLoader);
    video.addEventListener("loadeddata", hideLoader);

    ${
      isHLS
        ? `
    if (typeof Hls !== "undefined" && Hls.isSupported()) {
      var hls = new Hls({
        xhrSetup: function(xhr, xhrUrl) {
          // The proxy endpoint rewrites m3u8 content so segment URLs are already proxied.
          // Don't re-proxy URLs that are already going through our proxy.
          var finalUrl = xhrUrl;
          if (xhrUrl.indexOf("/api/proxy") !== -1) {
            // Already a proxy URL (from m3u8 rewriting) - extract just the path
            if (xhrUrl.startsWith("http")) {
              // The proxy rewrites to https://host/api/proxy?url=... - extract path
              try { finalUrl = new URL(xhrUrl).pathname + new URL(xhrUrl).search; } catch(e) { finalUrl = xhrUrl; }
            }
            // else it's already a relative /api/proxy URL, use as-is
          } else {
            // Not yet proxied - proxy it
            finalUrl = proxyUrl(xhrUrl);
          }
          console.log("HLS fetch:", xhrUrl.substring(0, 60), "->", finalUrl.substring(0, 60));
          xhr.open("GET", finalUrl, true);
        },
        enableWorker: false,
        lowLatencyMode: false,
        backBufferLength: 90
      });
      hls.loadSource(proxyUrl(rawUrl));
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, function() {
        console.log("HLS manifest loaded, starting playback");
        video.play().catch(function(e){ console.log("Autoplay blocked:", e); });
      });
      hls.on(Hls.Events.ERROR, function(ev, data) {
        console.error("HLS Error:", data.type, data.details);
        if (data.fatal) {
          if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            console.log("Recovering from media error...");
            hls.recoverMediaError();
          } else if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            console.log("Network error, retrying...");
            setTimeout(function(){ hls.startLoad(); }, 1000);
          } else {
            console.log("Fatal error, trying direct load");
            hls.destroy();
            video.src = proxyUrl(rawUrl);
            video.play().catch(function(){});
          }
        }
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      // Safari native HLS
      video.src = proxyUrl(rawUrl);
      video.play().catch(function(){});
    } else {
      loader.textContent = "HLS not supported in this browser";
    }`
        : `
    video.src = proxyUrl(rawUrl);
    video.play().catch(function(){});
    `
    }
  <\\/script>
</body>
</html>`;

  res.setHeader("Content-Type", "text/html");
  res.send(playerHtml);
});

// Serve frontend files (for Render / Railway deployment)
const distPath = path.join(__dirname, "../dist");
// ==========================================
// PERSONAL PHOTO ROUTE (TELEGRAM)
// ==========================================
app.get("/api/personal/photos", async (req, res) => {
  try {
    const { getTelegramPhotos } = await import('./_lib/telegramPhoto.js');
    const photos = await getTelegramPhotos();
    res.json({ success: true, data: photos });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete("/api/personal/photos", async (req, res) => {
  try {
    const { id } = req.query;
    if (!id) return res.status(400).json({ success: false, error: "Missing photo id" });
    const { deleteTelegramPhoto } = await import('./_lib/telegramPhoto.js');
    const success = await deleteTelegramPhoto(id);
    res.json({ success });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post("/api/telegram/webhook", async (req, res) => {
  const { handleTelegramWebhook } = await import('./_lib/telegramWebhook.js');
  return handleTelegramWebhook(req, res);
});

app.get("/api/telegram/setwebhook", async (req, res) => {
  const { setTelegramWebhook } = await import('./_lib/telegramWebhook.js');
  return setTelegramWebhook(req, res);
});

app.get("/api/telegram/image", async (req, res) => {
  const { proxyTelegramImage } = await import('./_lib/telegramImageProxy.js');
  return proxyTelegramImage(req, res);
});

// ==========================================
// PERSONAL VIDEO ROUTE (GOOGLE DRIVE — MULTI-FOLDER SUPPORT)
// ==========================================
app.get("/api/personal/drive/config", async (req, res) => {
  try {
    const { getSavedDriveFolderLinks } = await import('./_lib/driveFolder.js');
    const folderLinks = await getSavedDriveFolderLinks();
    res.json({
      success: true,
      folderLinks,
      folderLink: folderLinks[0] || "",
      totalFolders: folderLinks.length
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post("/api/personal/drive/config", async (req, res) => {
  try {
    const { folderLink, folderLinks, action = "save" } = req.body || {};
    const { saveDriveFolderLinks, addDriveFolderLink } = await import('./_lib/driveFolder.js');

    let updatedLinks = [];
    if (action === "add" && folderLink) {
      updatedLinks = await addDriveFolderLink(folderLink);
    } else if (Array.isArray(folderLinks) && folderLinks.length > 0) {
      updatedLinks = await saveDriveFolderLinks(folderLinks);
    } else if (folderLink) {
      updatedLinks = await saveDriveFolderLinks([folderLink]);
    } else {
      return res.status(400).json({ success: false, error: "Link folder Google Drive wajib diisi." });
    }

    res.json({
      success: true,
      folderLinks: updatedLinks,
      folderLink: updatedLinks[0] || "",
      totalFolders: updatedLinks.length,
      message: "Daftar link folder Google Drive berhasil disimpan."
    });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

app.delete("/api/personal/drive/config", async (req, res) => {
  try {
    const { link } = req.query;
    const { deleteDriveFolderLink } = await import('./_lib/driveFolder.js');
    const updatedLinks = await deleteDriveFolderLink(link);
    res.json({
      success: true,
      folderLinks: updatedLinks,
      totalFolders: updatedLinks.length,
      message: link ? "Folder Google Drive berhasil dihapus." : "Semua folder Google Drive berhasil dihapus."
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get("/api/personal/drive", async (req, res) => {
  try {
    const { getDriveVideos, getSavedDriveFolderLinks } = await import('./_lib/driveFolder.js');
    let targets = req.query.folderLinks || req.query.folderLink;
    if (!targets) {
      targets = await getSavedDriveFolderLinks();
    }

    if (!targets || (Array.isArray(targets) && targets.length === 0)) {
      return res.status(400).json({
        success: false,
        error: 'Link folder Google Drive belum diatur. Masukkan link folder atau simpan konfigurasi terlebih dahulu.'
      });
    }

    const result = await getDriveVideos(targets);
    res.json({
      success: true,
      data: result.videos,
      totalFolders: result.totalFolders,
      folderStats: result.folderStats,
      folderLinks: targets
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==========================================
// PERSONAL VAULT PIN LOCK ROUTES
// ==========================================
const pinAttempts = new Map();
const PIN_MAX_ATTEMPTS = 5;
const PIN_LOCK_MS = 60 * 1000;

function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

function checkPinRateLimit(ip) {
  const now = Date.now();
  const entry = pinAttempts.get(ip);
  if (!entry) return { allowed: true };
  if (entry.lockUntil && entry.lockUntil > now) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((entry.lockUntil - now) / 1000),
    };
  }
  if (entry.lockUntil && entry.lockUntil <= now) {
    pinAttempts.delete(ip);
  }
  return { allowed: true };
}

function recordPinFailure(ip) {
  const now = Date.now();
  const entry = pinAttempts.get(ip) || { count: 0, lockUntil: 0 };
  entry.count += 1;
  if (entry.count >= PIN_MAX_ATTEMPTS) {
    entry.lockUntil = now + PIN_LOCK_MS;
    entry.count = 0;
  }
  pinAttempts.set(ip, entry);
  // Prevent unbounded growth on long-running processes
  if (pinAttempts.size > 500) {
    for (const [k, v] of pinAttempts.entries()) {
      if (!v.lockUntil || v.lockUntil < now) pinAttempts.delete(k);
    }
  }
}

app.get("/api/personal/pin/status", async (req, res) => {
  try {
    const { getVaultPinStatus } = await import("./_lib/vaultPin.js");
    const status = await getVaultPinStatus();
    res.json({ success: true, ...status });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post("/api/personal/pin/verify", async (req, res) => {
  try {
    const ip = getClientIp(req);
    const limit = checkPinRateLimit(ip);
    if (!limit.allowed) {
      return res.status(429).json({
        success: false,
        valid: false,
        error: `Terlalu banyak percobaan PIN. Coba lagi dalam ${limit.retryAfterSec} detik.`,
      });
    }
    const { pin = "" } = req.body || {};
    const { verifyVaultPin } = await import("./_lib/vaultPin.js");
    const result = await verifyVaultPin(pin);
    if (!result.valid) {
      recordPinFailure(ip);
    } else {
      pinAttempts.delete(ip);
    }
    res.json({ success: true, ...result });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post("/api/personal/pin/set", async (req, res) => {
  try {
    const ip = getClientIp(req);
    const limit = checkPinRateLimit(ip);
    if (!limit.allowed) {
      return res.status(429).json({
        success: false,
        error: `Terlalu banyak percobaan PIN. Coba lagi dalam ${limit.retryAfterSec} detik.`,
      });
    }
    const { currentPin = "", newPin = "" } = req.body || {};
    const { setVaultPin } = await import("./_lib/vaultPin.js");
    const result = await setVaultPin({ currentPin, newPin });
    if (!result.success) {
      if (result.error === "PIN lama tidak sesuai.") recordPinFailure(ip);
      return res.status(400).json(result);
    }
    pinAttempts.delete(ip);
    res.json(result);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==========================================
// CLOUD FAVORITES SYNC ROUTES (MONGODB)
// ==========================================
app.get("/api/favorites/sync", async (req, res) => {
  try {
    const { key } = req.query;
    const { getCloudFavorites } = await import("./_lib/favoritesDb.js");
    const data = await getCloudFavorites(key);
    res.json({ success: true, ...data });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post("/api/favorites/sync", async (req, res) => {
  try {
    const { syncKey, favorites, mode = "replace" } = req.body || {};
    const { saveCloudFavorites } = await import("./_lib/favoritesDb.js");
    const data = await saveCloudFavorites(syncKey, favorites, mode);
    res.json({ success: true, ...data });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==========================================
// JAVTIFUL STREAMING ROUTES (Additional JAV Source)
// ==========================================
app.get("/api/javtiful/list", async (req, res) => {
  try {
    const { page = 1, search = "", sort = "popular_week", category = "" } = req.query;
    const { getJavtifulVideos } = await import("./_lib/scraperJavtiful.js");
    const data = await getJavtifulVideos({
      page: parseInt(page, 10) || 1,
      search,
      sort,
      category,
    });
    res.json({ success: true, ...data });
  } catch (error) {
    console.error("[Javtiful List Error]", error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get("/api/javtiful/detail", async (req, res) => {
  try {
    const { slug } = req.query;
    if (!slug) return res.status(400).json({ success: false, error: "Missing slug" });
    const { getJavtifulDetail } = await import("./_lib/scraperJavtiful.js");
    const data = await getJavtifulDetail(slug);
    res.json({ success: true, data });
  } catch (error) {
    console.error("[Javtiful Detail Error]", error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get("/api/javtiful/image", async (req, res) => {
  const { proxyJavtifulImageHandler } = await import("./_lib/scraperJavtiful.js");
  return proxyJavtifulImageHandler(req, res);
});

app.get("/api/javtiful/stream", async (req, res) => {
  const { streamJavtifulMedia } = await import("./_lib/scraperJavtiful.js");
  return streamJavtifulMedia(req, res);
});

// ==========================================
// REELS RANDOM VERTICAL FEED ROUTE
// ==========================================
app.get("/api/reels/feed", async (req, res) => {
  try {
    const { source = "all" } = req.query;
    const { getRandomReelsFeed } = await import("./_lib/reelsFeed.js");
    const data = await getRandomReelsFeed({ source: String(source || "all") });
    res.json({ success: true, ...data });
  } catch (error) {
    console.error("[Reels Feed Error]", error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==========================================
// OTAKUDESU ANIME ROUTES — DB-First (Cache → Scrape → Save)
// ==========================================

app.get("/api/anime/ongoing", async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    // 1. Coba ambil dari DB
    let data = await getOngoingFromDb(page);
    let source = 'db';
    // 2. Cache miss → scrape live
    if (!data) {
      console.log(`[Anime] Ongoing p${page}: cache miss, scraping...`);
      data = await scrapeOngoingAnime(page);
      // 3. Simpan ke DB (non-blocking)
      saveOngoingToDb(page, data).catch(e => console.warn('[AnimeDb] save ongoing error:', e.message));
      source = 'live';
    }
    res.json({ ...data, _source: source });
  } catch (err) {
    console.error('[Otakudesu] Ongoing Error:', err.message);
    res.status(500).json({ error: 'Gagal mengambil daftar anime ongoing', details: err.message });
  }
});

app.get("/api/anime/completed", async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    let data = await getCompletedFromDb(page);
    let source = 'db';
    if (!data) {
      console.log(`[Anime] Completed p${page}: cache miss, scraping...`);
      data = await scrapeCompletedAnime(page);
      saveCompletedToDb(page, data).catch(e => console.warn('[AnimeDb] save completed error:', e.message));
      source = 'live';
    }
    res.json({ ...data, _source: source });
  } catch (err) {
    console.error('[Otakudesu] Completed Error:', err.message);
    res.status(500).json({ error: 'Gagal mengambil daftar anime completed', details: err.message });
  }
});

app.get("/api/anime/search", async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q) return res.json({ animeList: [], query: '' });

    // 1. Coba DB search (dari cache detail yang sudah ada)
    const dbResults = await searchAnimeFromDb(q);
    if (dbResults && dbResults.length > 0) {
      console.log(`[Anime] Search "${q}": ${dbResults.length} results from DB`);
      return res.json({ animeList: dbResults, query: q, _source: 'db' });
    }

    // 2. Fallback: scrape live
    console.log(`[Anime] Search "${q}": DB empty, scraping...`);
    const data = await searchAnime(q);
    res.json({ ...data, _source: 'live' });
  } catch (err) {
    console.error('[Otakudesu] Search Error:', err.message);
    res.status(500).json({ error: 'Gagal mencari anime', details: err.message });
  }
});

app.get("/api/anime/detail/:slug", async (req, res) => {
  try {
    const { slug } = req.params;
    let data = await getDetailFromDb(slug);
    let source = 'db';
    if (!data) {
      console.log(`[Anime] Detail ${slug}: cache miss, scraping...`);
      data = await scrapeAnimeDetail(slug);
      saveDetailToDb(slug, data).catch(e => console.warn('[AnimeDb] save detail error:', e.message));
      source = 'live';
    }
    res.json({ ...data, _source: source });
  } catch (err) {
    console.error('[Otakudesu] Detail Error:', err.message);
    res.status(500).json({ error: 'Gagal mengambil detail anime', details: err.message });
  }
});

app.get("/api/anime/watch/:slug", async (req, res) => {
  try {
    const { slug } = req.params;
    let data = await getEpisodeFromDb(slug);
    let source = 'db';
    if (!data) {
      console.log(`[Anime] Watch ${slug}: cache miss, scraping...`);
      data = await scrapeEpisodeStreaming(slug);
      saveEpisodeToDb(slug, data).catch(e => console.warn('[AnimeDb] save episode error:', e.message));
      source = 'live';
    }
    res.json({ ...data, _source: source });
  } catch (err) {
    console.error('[Otakudesu] Watch Error:', err.message);
    res.status(500).json({ error: 'Gagal mengambil streaming episode', details: err.message });
  }
});

app.all("/api/anime/stream-source", async (req, res) => {
  try {
    const params = req.method === "POST" ? req.body : req.query;
    const { id, i, q, nonceAction, streamAction, episodeSlug } = params;

    if (!id || i === undefined || !q) {
      return res.status(400).json({ error: "Parameter id, i, dan q diperlukan" });
    }

    const data = await fetchStreamUrl({ id, i, q, nonceAction, streamAction });
    if (episodeSlug && data?.url) {
      saveResolvedMirror(episodeSlug, q, data.url).catch(e => console.warn('[AnimeDb] saveResolvedMirror error:', e.message));
    }
    res.json(data);
  } catch (err) {
    console.error('[Otakudesu] Stream Source Error:', err.message);
    res.status(500).json({ error: 'Gagal memuat mirror resolusi', details: err.message });
  }
});

// ─── Stream Player Proxy (Unblocks DesuStream CSP frame-ancestors) ────────────
app.get("/api/anime/stream-player", async (req, res) => {
  try {
    const targetUrl = req.query.url;
    if (!targetUrl) {
      return res.status(400).send("Parameter url diperlukan");
    }

    const embedRes = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Referer': 'https://otakudesu.blog/',
      },
    });

    const html = await embedRes.text();
    const fileMatch = html.match(/file:\s*["']([^"']+)["']/);
    const videoUrl = fileMatch ? fileMatch[1] : null;

    res.removeHeader('X-Frame-Options');
    res.setHeader('Content-Security-Policy', "frame-ancestors *");
    res.setHeader('Content-Type', 'text/html; charset=utf-8');

    if (videoUrl) {
      const playerHtml = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Player</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 100%; height: 100%; background: #000; overflow: hidden; display: flex; align-items: center; justify-content: center; }
    video { width: 100%; height: 100%; max-height: 100vh; object-fit: contain; }
  </style>
</head>
<body>
  <video
    id="player"
    src="${videoUrl}"
    controls
    autoplay
    playsinline
    preload="auto"
  ></video>
</body>
</html>`;
      return res.send(playerHtml);
    }

    const baseDomain = new URL(targetUrl).origin;
    const modifiedHtml = html
      .replace(/<head>/i, `<head><base href="${baseDomain}/">`)
      .replace(/content-security-policy/gi, 'csp-off');
    return res.send(modifiedHtml);
  } catch (err) {
    console.error('[Stream Player Error]:', err.message);
    res.status(500).send(`<html><body style="background:#000;color:#fff;display:flex;align-items:center;justify-content:center;height:100%;font-family:sans-serif;"><p>Gagal memuat video player: ${err.message}</p></body></html>`);
  }
});

// ─── Sync trigger endpoint ─────────────────────────────────────────────────────
app.post("/api/anime/sync", async (req, res) => {
  try {
    const { mode = 'ongoing', forceUpdate = false, secret } = req.body || {};
    // Simple secret check (opsional — set env SYNC_SECRET)
    const syncSecret = process.env.SYNC_SECRET;
    if (syncSecret && secret !== syncSecret) {
      return res.status(401).json({ error: 'Unauthorized: invalid sync secret' });
    }

    const validModes = ['ongoing', 'completed', 'details', 'full'];
    if (!validModes.includes(mode)) {
      return res.status(400).json({ error: `Mode tidak valid. Pilih: ${validModes.join(', ')}` });
    }

    // Run sync async (jangan tunggu, langsung return)
    console.log(`[Sync API] Triggered: mode=${mode} force=${forceUpdate}`);
    res.json({ success: true, message: `Sync "${mode}" dimulai di background. Cek /api/anime/sync/status.` });

    // Background execution
    runSync({ mode, forceUpdate }).then(result => {
      console.log('[Sync API] Completed:', result);
    }).catch(err => {
      console.error('[Sync API] Failed:', err.message);
    });

  } catch (err) {
    console.error('[Sync API] Error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/anime/sync/status", async (req, res) => {
  try {
    const log = await getLastSyncLog();
    if (!log) return res.json({ message: 'Belum ada sync yang pernah dijalankan.' });
    res.json(log);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// TERABOX WATCH / STREAM RESOLVER & PROXY
// ==========================================
app.post("/api/terabox/resolve", async (req, res) => {
  try {
    const {
      resolveRequestCookie,
      resolveTeraBoxShare,
    } = await import("./_lib/terabox.js");
    const { url, pwd = "", dir = "" } = req.body || {};
    const cookie = resolveRequestCookie(req);
    const data = await resolveTeraBoxShare({ url, pwd, dir, cookie });
    res.json(data);
  } catch (err) {
    const status = err.needsPassword ? 401 : err.blocked ? 403 : 400;
    res.status(status).json({
      error: err.message || "Gagal memuat link TeraBox.",
      needsPassword: Boolean(err.needsPassword),
      needsCookie: Boolean(err.needsCookie),
      blocked: Boolean(err.blocked),
    });
  }
});

app.post("/api/terabox/stream", async (req, res) => {
  try {
    const {
      resolveRequestCookie,
      resolveTeraBoxStream,
    } = await import("./_lib/terabox.js");
    const cookie = resolveRequestCookie(req);
    const data = await resolveTeraBoxStream({
      ...(req.body || {}),
      cookie,
    });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message || "Gagal menyiapkan stream TeraBox." });
  }
});

app.get("/api/terabox/m3u8", async (req, res) => {
  try {
    const {
      getStreamSession,
      isAllowedTeraBoxMediaUrl,
      fetchTeraBoxProxyResponse,
      resolveRequestCookie,
    } = await import("./_lib/terabox.js");

    const { sid = "", target = "" } = req.query;
    if (!target || !isAllowedTeraBoxMediaUrl(String(target))) {
      return res.status(400).send("Invalid TeraBox stream target");
    }

    const session = getStreamSession(String(sid)) || {
      cookie: resolveRequestCookie(req),
      referer: "https://www.1024terabox.com/",
    };

    const upstream = await fetchTeraBoxProxyResponse(String(target), session);
    if (!upstream.ok) {
      return res.status(upstream.status).send(`TeraBox stream HTTP ${upstream.status}`);
    }

    const text = await upstream.text();
    if (!text.includes("#EXTM3U")) {
      return res.status(502).send("Response bukan playlist M3U8 yang valid.");
    }

    const sidParam = encodeURIComponent(String(sid));
    const rewriteTarget = (rawLine) => {
      const abs = new URL(rawLine, String(target)).href;
      if (!isAllowedTeraBoxMediaUrl(abs)) return rawLine;
      const isNestedPlaylist = abs.includes(".m3u8") || abs.includes("/share/streaming");
      const endpoint = isNestedPlaylist ? "/api/terabox/m3u8" : "/api/terabox/media";
      return `${endpoint}?sid=${sidParam}&target=${encodeURIComponent(abs)}`;
    };

    const rewritten = text
      .split(/\r?\n/)
      .map((line) => {
        const trimmed = line.trim();
        if (!trimmed) return line;
        if (trimmed.startsWith("#")) {
          return line.replace(/URI="([^"]+)"/g, (_, uri) => `URI="${rewriteTarget(uri)}"`);
        }
        return rewriteTarget(trimmed);
      })
      .join("\n");

    res.setHeader("Content-Type", "application/vnd.apple.mpegurl");
    res.setHeader("Cache-Control", "no-store");
    res.send(rewritten);
  } catch (err) {
    console.error("[TeraBox M3U8 Error]:", err.message);
    if (!res.headersSent) res.status(500).send(err.message);
  }
});

app.get("/api/terabox/media", async (req, res) => {
  try {
    const {
      getStreamSession,
      isAllowedTeraBoxMediaUrl,
      fetchTeraBoxProxyResponse,
      resolveRequestCookie,
    } = await import("./_lib/terabox.js");

    const { sid = "", target = "", download = "", filename = "video.mp4" } = req.query;
    if (!target || !isAllowedTeraBoxMediaUrl(String(target))) {
      return res.status(400).send("Invalid TeraBox media target");
    }

    const session = getStreamSession(String(sid)) || {
      cookie: resolveRequestCookie(req),
      referer: "https://www.1024terabox.com/",
    };

    const extraHeaders = {};
    if (req.headers.range) {
      extraHeaders.Range = req.headers.range;
    }

    const upstream = await fetchTeraBoxProxyResponse(String(target), session, extraHeaders);
    if (!upstream.ok && upstream.status !== 206) {
      return res.status(upstream.status).send(`TeraBox media HTTP ${upstream.status}`);
    }

    const contentType = upstream.headers.get("content-type");
    const contentRange = upstream.headers.get("content-range");
    const contentLength = upstream.headers.get("content-length");
    const acceptRanges = upstream.headers.get("accept-ranges");

    res.setHeader("Content-Type", contentType || "video/mp4");
    if (contentRange) res.setHeader("Content-Range", contentRange);
    if (contentLength) res.setHeader("Content-Length", contentLength);
    if (acceptRanges) res.setHeader("Accept-Ranges", acceptRanges);
    if (download === "1" || download === "true") {
      const safeName = String(filename).replace(/["\r\n]/g, "");
      res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
    }

    res.status(upstream.status);
    upstream.body.pipe(res);
    upstream.body.on("error", () => res.end());
  } catch (err) {
    console.error("[TeraBox Media Error]:", err.message);
    if (!res.headersSent) res.status(500).send(err.message);
  }
});

// ==========================================
// SOURCE HEALTH CHECK & CACHE MANAGEMENT
// ==========================================
const HEALTH_SOURCES = [
  { id: "hentaiplay", name: "HentaiPlay", category: "Video", url: "https://hentaiplay.net/" },
  { id: "oreno3d", name: "Oreno3D", category: "3D MMD", url: "https://oreno3d.com/" },
  { id: "iwara", name: "Iwara API", category: "3D MMD", url: "https://api.iwara.tv/videos?limit=1" },
  { id: "javtiful", name: "Javtiful", category: "Video", url: "https://javtiful.com/" },
  { id: "javguru", name: "Jav.Guru", category: "Video", url: "https://jav.guru/" },
  { id: "porn3dx", name: "Porn3dx", category: "3D Render", url: "https://porn3dx.com/" },
  { id: "doujin", name: "Doujin Desu", category: "Manga", url: "https://doujindesu.tv/" },
  { id: "nhentai", name: "Nhentai", category: "Manga", url: "https://nhentai.net/" },
  { id: "realbooru", name: "Realbooru", category: "Foto", url: "https://realbooru.com/" },
  { id: "terabox", name: "TeraBox", category: "Cloud Player", url: "https://www.1024terabox.com/" },
];

app.get("/api/health/sources", async (req, res) => {
  try {
    const { fetchWithDoH } = await import("./_lib/dohAgent.js");
    const checkOne = async (src) => {
      const start = Date.now();
      try {
        const upstream = await fetchWithDoH(src.url, {
          method: "GET",
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
            Accept: "text/html,application/json,*/*;q=0.8",
          },
          timeout: 6000,
        });
        const latencyMs = Date.now() - start;
        const statusCode = upstream.status;
        const cfMitigated = upstream.headers?.get?.("cf-mitigated") || "";
        const isChallenge =
          statusCode === 403 || statusCode === 503 || cfMitigated.toLowerCase().includes("challenge");

        if (upstream.ok) {
          return { ...src, status: "ok", statusCode, latencyMs, note: "Normal" };
        }
        if (isChallenge) {
          return {
            ...src,
            status: "blocked",
            statusCode,
            latencyMs,
            note: "Proteksi Cloudflare / perlu proxy fallback",
          };
        }
        return {
          ...src,
          status: "error",
          statusCode,
          latencyMs,
          note: `HTTP ${statusCode}`,
        };
      } catch (err) {
        return {
          ...src,
          status: "error",
          statusCode: 0,
          latencyMs: Date.now() - start,
          note: err.message?.slice(0, 80) || "Timeout / gagal terhubung",
        };
      }
    };

    const settled = await Promise.allSettled(HEALTH_SOURCES.map(checkOne));
    const sources = settled.map((s, idx) =>
      s.status === "fulfilled"
        ? s.value
        : { ...HEALTH_SOURCES[idx], status: "error", statusCode: 0, latencyMs: 0, note: "Probe error" }
    );

    const summary = {
      total: sources.length,
      ok: sources.filter((s) => s.status === "ok").length,
      blocked: sources.filter((s) => s.status === "blocked").length,
      error: sources.filter((s) => s.status === "error").length,
    };

    res.json({
      checkedAt: new Date().toISOString(),
      cacheStats: {
        iwaraList: IWARA_LIST_CACHE.size,
        iwaraDetail: IWARA_DETAIL_CACHE.size,
      },
      summary,
      sources,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Gagal memeriksa status sumber." });
  }
});

app.post("/api/health/clear-cache", async (req, res) => {
  try {
    const iwaraList = IWARA_LIST_CACHE.size;
    const iwaraDetail = IWARA_DETAIL_CACHE.size;
    IWARA_LIST_CACHE.clear();
    IWARA_DETAIL_CACHE.clear();

    let oreno3d = 0;
    try {
      const { clearOreno3dCache } = await import("./_lib/scraperOreno3d.js");
      oreno3d = clearOreno3dCache();
    } catch {
      // ignore optional module error
    }

    res.json({
      success: true,
      cleared: { iwaraList, iwaraDetail, oreno3d },
      totalCleared: iwaraList + iwaraDetail + oreno3d,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Gagal membersihkan cache." });
  }
});

app.use(express.static(distPath));

app.get(/.*/, (req, res) => {
  res.sendFile(path.join(distPath, "index.html"));
});

// Always listen (Render/Railway need this)
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

export default app;
