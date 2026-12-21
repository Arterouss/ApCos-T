import * as cheerio from "cheerio";
import { fetchWithDoH } from "./dohAgent.js";
import { filterBlockedItems, filterBlockedTags } from "./contentFilter.js";

const BASE_URL = "https://oreno3d.com";
const ZENROWS_API_KEY =
  process.env.ZENROWS_API_KEY || "fd59cc48a92c0890bdf3aad5a12a0008d042f551";

const LIST_CACHE = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;

const DEFAULT_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "ja,en-US;q=0.9,en;q=0.8",
  Referer: `${BASE_URL}/`,
};

async function fetchHtml(targetUrl) {
  const isBlockedHtml = (html) =>
    !html ||
    html.length < 500 ||
    html.includes("Just a moment...") ||
    html.includes("cf-challenge-running") ||
    html.includes("Attention Required! | Cloudflare");

  // 1. Direct DoH (fast & free when residential/unblocked)
  try {
    const res = await fetchWithDoH(targetUrl, {
      headers: DEFAULT_HEADERS,
      timeout: 7000,
    });
    if (res.ok) {
      const html = await res.text();
      if (!isBlockedHtml(html)) {
        return cheerio.load(html);
      }
      console.warn(`[Oreno3d] DoH challenged for ${targetUrl}`);
    } else {
      console.warn(`[Oreno3d] DoH HTTP ${res.status} for ${targetUrl}`);
    }
  } catch (err) {
    console.warn(`[Oreno3d] DoH failed (${err.message}) for ${targetUrl}`);
  }

  // 2. ZenRows standard proxy (reliable on Vercel/datacenter IPs)
  try {
    const zenUrl = `https://api.zenrows.com/v1/?apikey=${ZENROWS_API_KEY}&url=${encodeURIComponent(targetUrl)}`;
    const res = await fetch(zenUrl, { signal: AbortSignal.timeout(15000) });
    if (res.ok) {
      const html = await res.text();
      if (!isBlockedHtml(html)) {
        return cheerio.load(html);
      }
    } else {
      console.warn(`[Oreno3d] ZenRows basic HTTP ${res.status}`);
    }
  } catch (err) {
    console.warn(`[Oreno3d] ZenRows basic failed: ${err.message}`);
  }

  // 3. ZenRows JS render fallback (handles strict Cloudflare JS challenge)
  const zenJsUrl = `https://api.zenrows.com/v1/?apikey=${ZENROWS_API_KEY}&js_render=true&url=${encodeURIComponent(targetUrl)}`;
  const jsRes = await fetch(zenJsUrl, { signal: AbortSignal.timeout(25000) });
  if (!jsRes.ok) {
    throw new Error(`Oreno3D Proxy HTTP ${jsRes.status}`);
  }
  const jsHtml = await jsRes.text();
  if (isBlockedHtml(jsHtml)) {
    throw new Error("Oreno3D diblokir proteksi Cloudflare sementara.");
  }
  return cheerio.load(jsHtml);
}

function makeProxyImg(rawUrl) {
  if (!rawUrl) return null;
  let abs = rawUrl.trim();
  if (abs.startsWith("//")) abs = `https:${abs}`;
  else if (!abs.startsWith("http")) abs = `${BASE_URL}${abs.startsWith("/") ? "" : "/"}${abs}`;
  if (abs.includes("thumbnails_small")) {
    abs = abs.replace("thumbnails_small", "thumbnails");
  }
  return `/api/oreno3d/image?url=${encodeURIComponent(abs)}`;
}

function parseArticleCards($) {
  const videos = [];
  const seen = new Set();

  $("article").each((_, el) => {
    const anchor = $(el).find('a[href*="/movies/"]').first();
    const link = anchor.attr("href") || $(el).find("a").first().attr("href") || "";
    const idMatch = link.match(/\/movies\/(\d+)/);
    if (!idMatch) return;

    const id = idMatch[1];
    if (seen.has(id)) return;
    seen.add(id);

    const title =
      $(el).find("h2.box-h2, h2, h3, .title").first().text().trim() ||
      $(el).find("img").attr("alt")?.trim() ||
      `Oreno3D #${id}`;

    const rawThumb =
      $(el).find("img").attr("data-src") ||
      $(el).find("img").attr("src") ||
      "";

    const author = $(el).find(".box-text1 .box-text-in").first().text().trim() || "Iwara Creator";

    const statNodes = $(el).find(".f-label-in .figure-text-in");
    const views = statNodes.eq(0).text().trim() || "0";
    const likes = statNodes.eq(1).text().trim() || "0";

    const rawTagStr = $(el).find(".box-text2 .box-text-in").text() || "";
    const tags = filterBlockedTags(
      Array.from(
        new Set(
          rawTagStr
            .split(/\s+/)
            .map((t) => t.trim())
            .filter(Boolean)
        )
      )
    ).slice(0, 6);

    videos.push({
      id,
      slug: id,
      iwaraId: id,
      iwaraSlug: id,
      title,
      thumbnail: makeProxyImg(rawThumb),
      views,
      likes,
      author,
      tags,
      externalVideoUrl: link.startsWith("http") ? link : `${BASE_URL}${link}`,
      originalUrl: link.startsWith("http") ? link : `${BASE_URL}${link}`,
    });
  });

  return filterBlockedItems(videos);
}

function parseTotalPages($, currentPage) {
  let maxPage = currentPage;
  $(".pagination a, ul.pagination li a").each((_, el) => {
    const href = $(el).attr("href") || "";
    const m = href.match(/[?&]page=(\d+)/);
    if (m) {
      const p = parseInt(m[1], 10);
      if (p > maxPage) maxPage = p;
    }
    const num = parseInt($(el).text().trim(), 10);
    if (!Number.isNaN(num) && num > maxPage) maxPage = num;
  });
  const hasNext =
    $(".pagination a[rel='next']").length > 0 ||
    $(".pagination a")
      .toArray()
      .some((el) => $(el).text().trim() === "›" || $(el).text().trim() === "››");
  return { totalPages: maxPage, hasMore: hasNext || currentPage < maxPage };
}

/**
 * Scrape Oreno3d listing by sort, keyword search, tag ID, character ID, or origin ID.
 */
export async function scrapeOreno3dList({
  page = 1,
  sort = "hot",
  search = "",
  tag = "",
  character = "",
  origin = "",
} = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  let targetUrl = `${BASE_URL}/`;
  const params = new URLSearchParams();

  if (search && search.trim()) {
    targetUrl = `${BASE_URL}/search`;
    params.set("keyword", search.trim());
    if (sort && ["hot", "favorites", "latest", "popularity"].includes(sort)) {
      params.set("sort", sort);
    }
  } else if (tag) {
    targetUrl = `${BASE_URL}/tags/${encodeURIComponent(tag)}`;
    if (sort) params.set("sort", sort);
  } else if (character) {
    targetUrl = `${BASE_URL}/characters/${encodeURIComponent(character)}`;
    if (sort) params.set("sort", sort);
  } else if (origin) {
    targetUrl = `${BASE_URL}/origins/${encodeURIComponent(origin)}`;
    if (sort) params.set("sort", sort);
  } else {
    const validSort = ["hot", "favorites", "latest", "popularity"].includes(sort)
      ? sort
      : "hot";
    params.set("sort", validSort);
  }

  if (safePage > 1) params.set("page", String(safePage));
  const qs = params.toString();
  const fullUrl = qs ? `${targetUrl}?${qs}` : targetUrl;

  const cached = LIST_CACHE.get(fullUrl);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  const $ = await fetchHtml(fullUrl);
  const videos = parseArticleCards($);
  const { totalPages, hasMore } = parseTotalPages($, safePage);

  const result = {
    videos,
    page: safePage,
    totalPages,
    hasMore: videos.length > 0 && hasMore,
  };
  if (videos.length > 0) {
    LIST_CACHE.set(fullUrl, { ts: Date.now(), data: result });
  }
  return result;
}

/**
 * Scrape detail page of a movie on Oreno3d (/movies/:id).
 */
export async function scrapeOreno3dDetail(id) {
  const cleanId = String(id || "").replace(/[^\d]/g, "");
  if (!cleanId) throw new Error("Invalid Oreno3d ID");

  const pageUrl = `${BASE_URL}/movies/${cleanId}`;
  const $ = await fetchHtml(pageUrl);

  const title =
    $("h1").first().text().trim() ||
    $("title").text().split("｜")[0].trim() ||
    `Oreno3D #${cleanId}`;

  const statNodes = $(".video-figure-label .figure-text-in, .f-label-in .figure-text-in");
  const views = statNodes.eq(0).text().trim() || "0";
  const likes = statNodes.eq(1).text().trim() || "0";

  const rawThumb =
    $(".video-img").attr("src") ||
    $(".video-player").attr("poster") ||
    $('meta[property="og:image"]').attr("content") ||
    "";

  const authorEl = $('a[href*="/authors/"]').first();
  const author =
    authorEl.text().replace("face", "").trim() ||
    $(".video-h2-authors").text().replace("作者コメント：", "").trim() ||
    "Iwara Creator";
  const authorHref = authorEl.attr("href") || "";
  const authorIdMatch = authorHref.match(/\/authors\/(\d+)/);
  const authorId = authorIdMatch ? authorIdMatch[1] : null;

  const authorComment = $(".video-information-comment").text().trim() || "";

  const origins = [];
  const seenOrigins = new Set();
  $('a.video-information[href*="/origins/"], .breadcrumbs a[href*="/origins/"]').each((_, el) => {
    const href = $(el).attr("href") || "";
    const m = href.match(/\/origins\/(\d+)/);
    const name = $(el).text().replace("local_library", "").trim();
    if (m && name && !seenOrigins.has(m[1])) {
      seenOrigins.add(m[1]);
      origins.push({ id: m[1], name });
    }
  });

  const characters = [];
  const seenChars = new Set();
  $('a.video-information[href*="/characters/"], .breadcrumbs a[href*="/characters/"]').each(
    (_, el) => {
      const href = $(el).attr("href") || "";
      const m = href.match(/\/characters\/(\d+)/);
      const name = $(el).text().replace("accessibility_new", "").trim();
      if (m && name && !seenChars.has(m[1])) {
        seenChars.add(m[1]);
        characters.push({ id: m[1], name });
      }
    }
  );

  const tags = [];
  const seenTagNames = new Set();
  $('a[href*="/tags/"]').each((_, el) => {
    const href = $(el).attr("href") || "";
    const m = href.match(/\/tags\/(\d+)/);
    const name = $(el)
      .text()
      .replace("local_offer", "")
      .trim();
    if (m && name && !seenTagNames.has(name)) {
      seenTagNames.add(name);
      tags.push({ id: m[1], name });
    }
  });

  const filteredTags = filterBlockedTags(tags);

  const watchHref =
    $("a.video-watch-btn2").attr("href") ||
    $(".video-figure a.pop_separate").attr("href") ||
    "";

  let iwaraVideoId = null;
  if (watchHref.includes("iwara.tv/video/")) {
    const parts = watchHref.split("iwara.tv/video/")[1]?.split("/");
    if (parts && parts[0]) iwaraVideoId = parts[0];
  } else {
    $('a[href*="iwara.tv/video/"]').each((_, el) => {
      const h = $(el).attr("href") || "";
      const parts = h.split("iwara.tv/video/")[1]?.split("/");
      if (!iwaraVideoId && parts && parts[0]) iwaraVideoId = parts[0];
    });
  }

  const related = parseArticleCards($)
    .filter((v) => v.id !== cleanId)
    .slice(0, 12);

  return {
    id: cleanId,
    slug: cleanId,
    iwaraId: iwaraVideoId || cleanId,
    iwaraVideoId: iwaraVideoId || null,
    title,
    thumbnail: makeProxyImg(rawThumb),
    views,
    likes,
    author,
    authorId,
    authorComment,
    origins,
    characters,
    tags: filteredTags,
    externalVideoUrl: pageUrl,
    originalUrl: watchHref || (iwaraVideoId ? `https://www.iwara.tv/video/${iwaraVideoId}` : pageUrl),
    related,
  };
}

export function clearOreno3dCache() {
  const count = LIST_CACHE.size;
  LIST_CACHE.clear();
  return count;
}
