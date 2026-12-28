import { fetchWithDoH } from "./dohAgent.js";
import { getRealbooruPosts, getRealbooruPost } from "./scraperRealbooru.js";
import { getCoomerRecentPosts } from "./scraperCoomer.js";
import { getJavtifulVideos, getJavtifulDetail } from "./scraperJavtiful.js";
import { scrapePorn3dxList, scrapePorn3dxDetail } from "./scraperPorn3dx.js";
import { scrapeOreno3dList } from "./scraperOreno3d.js";
import { filterBlockedItems } from "./contentFilter.js";

const R34_USER_ID = "5762968";
const R34_API_KEY =
  "3e73144a2a715c380366a52084f878446dcf717cbac9e14e1f5421e64eb7f4e8237a5fef5fd33474d0fcd046623d4e471fbf9da3485f6b1d2ae1c29ce8fb8233";

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Fetch random playable MP4 clips from Rule34 API
 */
async function fetchRule34Reels(limit = 6) {
  const pid = randomInt(0, 25);
  const tags = "mp4 -gay -yaoi -male_on_male -bara -futanari -furry";
  const url = `https://api.rule34.xxx/index.php?page=dapi&s=post&q=index&json=1&limit=${limit + 4}&pid=${pid}&tags=${encodeURIComponent(tags)}&user_id=${R34_USER_ID}&api_key=${R34_API_KEY}`;

  const res = await fetchWithDoH(url, { timeout: 10000 });
  if (!res.ok) return [];
  const data = await res.json();
  if (!Array.isArray(data)) return [];

  const mp4s = data.filter((p) => p.file_url && /\.(mp4|webm)(\?|$)/i.test(p.file_url));
  return mp4s.slice(0, limit).map((p) => ({
    id: `r34-${p.id}`,
    source: "Rule34",
    sourceKey: "rule34",
    title: (p.tags || `Rule34 #${p.id}`).split(" ").slice(0, 5).join(", "),
    tags: (p.tags || "").split(" ").filter(Boolean).slice(0, 6),
    videoUrl: `/api/proxy?url=${encodeURIComponent(p.file_url)}&referer=${encodeURIComponent("https://rule34.xxx/")}`,
    rawVideoUrl: p.file_url,
    posterUrl: p.preview_url
      ? `/api/proxy?url=${encodeURIComponent(p.preview_url)}&referer=${encodeURIComponent("https://rule34.xxx/")}`
      : "",
    detailLink: "/rule34",
    detailLabel: "Buka Rule34",
    score: p.score || 0,
    isFullVideo: true,
  }));
}

/**
 * Fetch random playable MP4 clips from Realbooru
 */
async function fetchRealbooruReels(limit = 4) {
  const page = randomInt(1, 12);
  const res = await getRealbooruPosts({ tags: "mp4", page });
  const posts = shuffleArray(res?.posts || []).slice(0, limit + 2);

  const settled = await Promise.allSettled(
    posts.map(async (p) => {
      const detail = await getRealbooruPost(p.id);
      if (!detail?.fileUrl || detail.isBlocked || !/\.(mp4|webm)/i.test(detail.fileUrl)) {
        return null;
      }
      return {
        id: `rb-${p.id}`,
        source: "Realbooru",
        sourceKey: "realbooru",
        title: (detail.tags || p.tags || []).slice(0, 5).join(", ") || `Realbooru #${p.id}`,
        tags: (detail.tags || p.tags || []).slice(0, 6),
        videoUrl: `/api/realbooru/media?url=${encodeURIComponent(detail.fileUrl)}`,
        rawVideoUrl: detail.fileUrl,
        posterUrl: p.previewUrl
          ? `/api/realbooru/media?url=${encodeURIComponent(p.previewUrl)}`
          : "",
        detailLink: `/realbooru`,
        detailLabel: "Buka Realbooru",
        isFullVideo: true,
      };
    })
  );

  return settled
    .filter((r) => r.status === "fulfilled" && r.value)
    .map((r) => r.value)
    .slice(0, limit);
}

/**
 * Fetch random JAV clips + pre-resolve 2 full-length HD JAV videos directly for Reels
 */
async function fetchJavtifulReels(limit = 6) {
  const sorts = ["popular_week", "most_viewed", "most_liked", "added_week"];
  const sort = sorts[randomInt(0, sorts.length - 1)];
  const page = randomInt(1, 10);

  const res = await getJavtifulVideos({ page, sort });
  const picked = shuffleArray((res?.videos || []).filter((v) => v.preview_url || v.slug)).slice(0, limit);

  // Resolve full HD stream for up to 2 items right away so Reels immediately includes full movies
  const fullTargetCount = Math.min(2, picked.length);
  const fullDetails = await Promise.allSettled(
    picked.slice(0, fullTargetCount).map((v) => getJavtifulDetail(v.slug))
  );

  return picked.map((v, idx) => {
    let resolvedFullUrl = null;
    if (idx < fullTargetCount && fullDetails[idx]?.status === "fulfilled") {
      resolvedFullUrl = fullDetails[idx].value?.streams?.[0]?.url || null;
    }

    const isFull = Boolean(resolvedFullUrl);
    return {
      id: `jt-${v.id}`,
      source: "Javtiful",
      sourceKey: "javtiful",
      title: v.title,
      tags: [v.type, v.quality, v.duration].filter(Boolean),
      videoUrl: resolvedFullUrl || v.preview_url,
      rawVideoUrl: resolvedFullUrl || v.raw_preview_url || v.preview_url,
      posterUrl: v.cover_url,
      detailLink: `/javtiful/${encodeURIComponent(v.slug)}`,
      detailLabel: "Halaman JAV",
      duration: v.duration,
      javtifulSlug: v.slug,
      isFullVideo: isFull,
      canLoadFull: !isFull,
    };
  });
}

/**
 * Fetch random creator video clips from Coomer.su
 */
async function fetchCoomerReels(limit = 5) {
  const offset = randomInt(0, 6) * 50;
  const res = await getCoomerRecentPosts({ offset });
  const posts = shuffleArray((res?.posts || []).filter((p) => p.has_video && p.videos?.length > 0));

  return posts.slice(0, limit).map((p) => {
    const vid = p.videos[0];
    return {
      id: `coomer-${p.service}-${p.user}-${p.id}`,
      source: "Coomer.su",
      sourceKey: "coomer",
      title: p.title || `@${p.user} (${p.service})`,
      tags: [p.service, p.user].filter(Boolean),
      videoUrl: vid.url,
      rawVideoUrl: vid.direct_url || vid.url,
      posterUrl: p.images?.[0]?.url || "",
      detailLink: `/coomer/${encodeURIComponent(p.service)}/${encodeURIComponent(p.user)}`,
      detailLabel: `Profil @${p.user}`,
      author: `@${p.user}`,
      isFullVideo: true,
    };
  });
}

/**
 * Fetch random 3D animation clips from Porn3dx
 */
async function fetchPorn3dxReels(limit = 3) {
  const page = randomInt(1, 8);
  const res = await scrapePorn3dxList(page);
  const rawList = (Array.isArray(res) ? res : res?.items || []).filter(
    (item) => item.type === "video"
  );
  const picked = shuffleArray(rawList).slice(0, limit + 3);

  const settled = await Promise.allSettled(
    picked.map(async (item) => {
      const slug = item.slug || item.id;
      if (!slug) return null;
      const detail = await scrapePorn3dxDetail(slug);
      const streamUrl = detail?.video_url || "";
      if (!streamUrl || streamUrl.includes(".m3u8")) return null;
      return {
        id: `p3dx-${item.id || slug}`,
        source: "Porn3dx",
        sourceKey: "porn3dx",
        title: detail?.title || item.title || "Porn3dx 3D",
        tags: ["3D Animation"],
        videoUrl: streamUrl.startsWith("/api/")
          ? streamUrl
          : `/api/porn3dx/stream?url=${encodeURIComponent(streamUrl)}`,
        rawVideoUrl: streamUrl,
        posterUrl: item.cover_url || detail?.cover_url || "",
        detailLink: `/porn3dx/${encodeURIComponent(slug)}`,
        detailLabel: "Tonton di Porn3dx",
        isFullVideo: true,
      };
    })
  );

  return settled
    .filter((r) => r.status === "fulfilled" && r.value)
    .map((r) => r.value)
    .slice(0, limit);
}

/**
 * Fetch random 3D MMD entries from Oreno3D (stream resolved lazily in Reels UI)
 */
async function fetchOreno3dReels(limit = 4) {
  const sorts = ["hot", "popularity", "latest"];
  const sort = sorts[randomInt(0, sorts.length - 1)];
  const page = randomInt(1, 5);
  const res = await scrapeOreno3dList({ page, sort });
  const picked = shuffleArray(res?.videos || []).slice(0, limit);

  return picked.map((v) => ({
    id: `oreno3d-${v.id}`,
    source: "Oreno3D",
    sourceKey: "oreno3d",
    title: v.title || `Oreno3D #${v.id}`,
    tags: (v.tags || []).slice(0, 5),
    videoUrl: "",
    rawVideoUrl: "",
    posterUrl: v.thumbnail || "",
    detailLink: `/oreno3d/${encodeURIComponent(v.id)}`,
    detailLabel: "Tonton di Oreno3D",
    author: v.author || "Oreno3D",
    oreno3dId: String(v.id),
    needsStreamResolve: true,
    isFullVideo: true,
  }));
}

/**
 * Aggregate randomized Reels feed from multiple video sources in ApiCos
 */
export async function getRandomReelsFeed({ source = "all" } = {}) {
  const tasks = [];

  if (source === "all" || source === "javtiful") {
    tasks.push(fetchJavtifulReels(source === "javtiful" ? 12 : 5));
  }
  if (source === "all" || source === "rule34") {
    tasks.push(fetchRule34Reels(source === "rule34" ? 12 : 5));
  }
  if (source === "all" || source === "coomer") {
    tasks.push(fetchCoomerReels(source === "coomer" ? 10 : 4));
  }
  if (source === "all" || source === "realbooru") {
    tasks.push(fetchRealbooruReels(source === "realbooru" ? 8 : 3));
  }
  if (source === "all" || source === "porn3dx") {
    tasks.push(fetchPorn3dxReels(source === "porn3dx" ? 6 : 3));
  }
  if (source === "all" || source === "oreno3d") {
    tasks.push(fetchOreno3dReels(source === "oreno3d" ? 10 : 4));
  }

  const results = await Promise.allSettled(tasks);
  let combined = [];
  for (const r of results) {
    if (r.status === "fulfilled" && Array.isArray(r.value)) {
      combined.push(...r.value);
    }
  }

  combined = filterBlockedItems(combined);
  const shuffled = shuffleArray(combined);

  return {
    items: shuffled,
    total: shuffled.length,
    source,
  };
}
