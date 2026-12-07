import * as cheerio from "cheerio";
import { fetchWithDoH } from "./dohAgent.js";
import { filterBlockedItems } from "./contentFilter.js";

const BASE_URL = "https://javtiful.com";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

function absUrl(src) {
  if (!src) return "";
  if (src.startsWith("//")) return "https:" + src;
  if (src.startsWith("http")) return src;
  return `${BASE_URL}${src.startsWith("/") ? "" : "/"}${src}`;
}

export function proxyJavtifulImage(rawUrl) {
  const full = absUrl(rawUrl);
  if (!full || full.includes("placeholder.svg")) return "";
  return `/api/proxy?url=${encodeURIComponent(full)}&referer=${encodeURIComponent(BASE_URL + "/")}`;
}

/**
 * Scrape list of videos from Javtiful (Indonesian titles & metadata)
 */
export async function getJavtifulVideos({
  page = 1,
  search = "",
  sort = "popular_week",
  category = "",
} = {}) {
  const p = Math.max(1, parseInt(page, 10) || 1);
  let targetUrl = `${BASE_URL}/id/videos?sort=${encodeURIComponent(sort)}&page=${p}`;

  if (search && search.trim()) {
    targetUrl = `${BASE_URL}/id/search?q=${encodeURIComponent(search.trim())}&page=${p}`;
  } else if (category && category.trim()) {
    targetUrl = `${BASE_URL}/id/videos/${encodeURIComponent(category.trim())}?page=${p}`;
  }

  const res = await fetchWithDoH(targetUrl, {
    headers: { "User-Agent": UA, Referer: `${BASE_URL}/` },
    timeout: 15000,
  });

  if (!res.ok) {
    throw new Error(`Javtiful HTTP ${res.status}`);
  }

  const html = await res.text();
  const $ = cheerio.load(html);
  const videos = [];
  const seen = new Set();

  $("article.video-card").each((_, el) => {
    const $card = $(el);
    const $thumbLink = $card.find("a.video-card__thumbnail").first();
    const href = $thumbLink.attr("href") || $card.find("a.video-card__title").attr("href") || "";
    const match = href.match(/\/video\/(\d+)\/([^/?#]+)/);
    if (!match) return;

    const id = match[1];
    const slug = `${match[1]}/${match[2]}`;
    if (seen.has(id)) return;
    seen.add(id);

    const $img = $thumbLink.find("img").first();
    const rawThumb =
      $img.attr("data-front-lazy-src") ||
      $img.attr("data-src") ||
      $img.attr("src") ||
      "";
    const previewUrl = absUrl($thumbLink.attr("data-front-video-preview-src") || "");

    const $details = $thumbLink.find(".video-card__details");
    const quality = $details.find("strong").text().trim() || "HD";
    const detailsClone = $details.clone();
    detailsClone.find("strong").remove();
    const duration = detailsClone.text().trim();

    const typeBadge = $thumbLink.find(".video-card__type").text().trim() || "JAV";
    const title =
      $card.find("a.video-card__title").attr("title") ||
      $card.find("a.video-card__title").text().trim() ||
      `JAV #${id}`;
    const meta = $card.find(".video-card__meta").text().replace(/\s+/g, " ").trim();

    videos.push({
      id,
      slug,
      title,
      cover_url: proxyJavtifulImage(rawThumb),
      raw_cover: absUrl(rawThumb),
      preview_url: previewUrl
        ? `/api/javtiful/stream?url=${encodeURIComponent(previewUrl)}`
        : "",
      raw_preview_url: previewUrl,
      quality,
      duration,
      type: typeBadge,
      meta,
      original_url: `${BASE_URL}/id/video/${slug}`,
    });
  });

  const hasNext =
    $("a[rel='next'], .pagination .page-item.active + .page-item a").length > 0 ||
    videos.length >= 20;

  return {
    videos: filterBlockedItems(videos),
    page: p,
    hasMore: hasNext,
  };
}

/**
 * Scrape detail page & resolve real 720p/1080p MP4 stream sources from Javtiful
 */
export async function getJavtifulDetail(slug) {
  const cleanSlug = String(slug || "").replace(/^\/+|\/+$/g, "");
  const detailUrl = `${BASE_URL}/id/video/${cleanSlug}`;

  const dRes = await fetchWithDoH(detailUrl, {
    headers: { "User-Agent": UA, Referer: `${BASE_URL}/` },
    timeout: 15000,
  });

  if (!dRes.ok) {
    throw new Error(`Javtiful Detail HTTP ${dRes.status}`);
  }

  const setCookies = dRes.headers.raw?.()["set-cookie"] || [];
  const cookieHeader = setCookies.map((c) => c.split(";")[0]).join("; ");
  const html = await dRes.text();
  const $ = cheerio.load(html);

  const title = $("h1").first().text().trim() || $("title").text().trim();

  // Extract playback config endpoint & poster from inline script
  const pbMatch = html.match(/"playback"\s*:\s*\{\s*"endpoint"\s*:\s*"([^"]+)"/);
  const posterMatch = html.match(/"videoPoster"\s*:\s*"([^"]+)"/);
  const rawPoster = posterMatch ? posterMatch[1].replace(/\\\//g, "/") : "";

  const tags = [];
  const actresses = [];
  $("a[href*='/tag/'], a[href*='/tags/'], a[href*='/category/']").each((_, el) => {
    const t = $(el).text().trim();
    if (t && !tags.includes(t)) tags.push(t);
  });
  $("a[href*='/actress/'], a[href*='/star/'], a[href*='/cast/']").each((_, el) => {
    const a = $(el).text().trim();
    if (a && !actresses.includes(a)) actresses.push(a);
  });

  // Extract related videos on the page
  const related = [];
  const seenRel = new Set();
  $("article.video-card").each((_, el) => {
    const $card = $(el);
    const href = $card.find("a.video-card__thumbnail").attr("href") || "";
    const m = href.match(/\/video\/(\d+)\/([^/?#]+)/);
    if (!m) return;
    const relSlug = `${m[1]}/${m[2]}`;
    if (relSlug === cleanSlug || seenRel.has(m[1])) return;
    seenRel.add(m[1]);

    const $img = $card.find("img").first();
    const rawThumb = $img.attr("data-front-lazy-src") || $img.attr("src") || "";
    const $details = $card.find(".video-card__details");
    const quality = $details.find("strong").text().trim() || "HD";
    const dClone = $details.clone();
    dClone.find("strong").remove();

    related.push({
      id: m[1],
      slug: relSlug,
      title: $card.find("a.video-card__title").attr("title") || $card.find("a.video-card__title").text().trim(),
      cover_url: proxyJavtifulImage(rawThumb),
      duration: dClone.text().trim(),
      quality,
    });
  });

  // Resolve playback sources via POST + redirect follow
  const resolvedStreams = [];
  if (pbMatch?.[1]) {
    const pbEndpoint = absUrl(pbMatch[1].replace(/\\\//g, "/"));
    try {
      const pbRes = await fetchWithDoH(pbEndpoint, {
        method: "POST",
        headers: {
          "User-Agent": UA,
          Referer: detailUrl,
          Origin: BASE_URL,
          "X-Requested-With": "XMLHttpRequest",
          ...(cookieHeader ? { Cookie: cookieHeader } : {}),
        },
        timeout: 12000,
      });

      if (pbRes.ok) {
        const pbJson = await pbRes.json();
        const sources = Array.isArray(pbJson?.sources) ? pbJson.sources : [];

        // Resolve redirect Location for each quality source in parallel
        await Promise.allSettled(
          sources.map(async (srcObj) => {
            if (!srcObj?.src) return;
            const tokenUrl = absUrl(srcObj.src);
            const rRes = await fetchWithDoH(tokenUrl, {
              headers: {
                "User-Agent": UA,
                Referer: detailUrl,
                ...(cookieHeader ? { Cookie: cookieHeader } : {}),
              },
              redirect: "manual",
              timeout: 10000,
            });
            const cdnLoc = rRes.headers.get("location");
            const finalTarget = cdnLoc ? absUrl(cdnLoc) : tokenUrl;

            resolvedStreams.push({
              label: srcObj.label || `${srcObj.size || 720}p`,
              size: srcObj.size || 720,
              type: srcObj.type || "video/mp4",
              url: `/api/javtiful/stream?url=${encodeURIComponent(finalTarget)}`,
              directUrl: finalTarget,
            });
          })
        );
      }
    } catch (e) {
      console.warn("[Javtiful] Playback resolve error:", e.message);
    }
  }

  // Highest quality first
  resolvedStreams.sort((a, b) => (b.size || 0) - (a.size || 0));

  return {
    id: cleanSlug.split("/")[0],
    slug: cleanSlug,
    title,
    cover_url: proxyJavtifulImage(rawPoster),
    tags,
    actresses,
    streams: resolvedStreams,
    related: filterBlockedItems(related.slice(0, 12)),
    original_url: detailUrl,
  };
}

/**
 * Range-bounded streaming proxy for Javtiful CDN (cdn.jav.si / jav.si)
 * Caps each chunk to 2MB to stay well within Vercel 4.5MB serverless payload limits.
 */
export async function streamJavtifulMedia(req, res) {
  const { url, download, filename } = req.query;
  if (!url) return res.status(400).send("Missing url");

  try {
    const decodedUrl = decodeURIComponent(url);
    const MAX_CHUNK = 2 * 1024 * 1024; // 2 MB chunk

    const headers = {
      "User-Agent": UA,
      Origin: BASE_URL,
      Referer: `${BASE_URL}/`,
    };

    if (req.headers.range) {
      const m = req.headers.range.match(/bytes=(\d+)-(\d*)/);
      if (m) {
        const start = parseInt(m[1], 10);
        const reqEnd = m[2] ? parseInt(m[2], 10) : start + MAX_CHUNK - 1;
        const cappedEnd = Math.min(reqEnd, start + MAX_CHUNK - 1);
        headers["Range"] = `bytes=${start}-${cappedEnd}`;
      } else {
        headers["Range"] = req.headers.range;
      }
    } else if (!download) {
      // Initial request without Range: serve first 2MB partial so browser switches to chunked 206 seeking
      headers["Range"] = `bytes=0-${MAX_CHUNK - 1}`;
    }

    const upstream = await fetchWithDoH(decodedUrl, {
      headers,
      timeout: 25000,
    });

    if (!upstream.ok && upstream.status !== 206) {
      return res.status(upstream.status).send(`Upstream error ${upstream.status}`);
    }

    const ct = upstream.headers.get("content-type") || "video/mp4";
    const cr = upstream.headers.get("content-range");
    const cl = upstream.headers.get("content-length");
    const ar = upstream.headers.get("accept-ranges") || "bytes";

    res.setHeader("Content-Type", ct);
    res.setHeader("Accept-Ranges", ar);
    res.setHeader("Access-Control-Allow-Origin", "*");
    if (cr) res.setHeader("Content-Range", cr);
    if (cl) res.setHeader("Content-Length", cl);

    if (download === "1" || download === "true") {
      const safeName = String(filename || "javtiful_video.mp4").replace(/["\r\n]/g, "");
      res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
    }

    res.status(upstream.status);
    upstream.body.pipe(res);
    upstream.body.on("error", () => {
      try { res.end(); } catch {}
    });
  } catch (err) {
    console.error("[Javtiful Stream Error]", err.message);
    if (!res.headersSent) res.status(500).send(err.message);
  }
}
