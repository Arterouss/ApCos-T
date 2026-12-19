import crypto from "crypto";
import fetch from "node-fetch";
import { fetchWithDoH } from "./dohAgent.js";

const TERABOX_HOSTS = ["www.1024terabox.com", "www.terabox.com"];

const ALLOWED_SHARE_DOMAINS = [
  "terabox.com",
  "1024terabox.com",
  "teraboxapp.com",
  "terabox.app",
  "4funbox.com",
  "mirrobox.com",
  "nephobox.com",
  "momerybox.com",
  "teraboxlink.com",
  "terasharelink.com",
  "terafileshare.com",
  "freeterabox.com",
  "tibibox.com",
  "gibibox.com",
  "1024tera.com",
  "teraboxshare.com",
];

const DEFAULT_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

const STREAM_SESSIONS = new Map();
const SESSION_TTL_MS = 2 * 60 * 60 * 1000;

export function normalizeCookie(raw) {
  const val = String(raw || "").trim();
  if (!val) return "";
  if (val.includes("=")) return val;
  return `ndus=${val}`;
}

export function resolveRequestCookie(req) {
  const headerCookie = req?.headers?.["x-terabox-cookie"];
  const envCookie = process.env.TERABOX_COOKIE || process.env.TERABOX_NDUS || "";
  return normalizeCookie(headerCookie || envCookie);
}

export function parseTeraBoxShareInput(input) {
  const raw = String(input || "").trim();
  if (!raw) throw new Error("Masukkan link atau kode share TeraBox terlebih dahulu.");

  // Allow direct surl code (alphanumeric, e.g. 1AbCdEfG)
  if (!/^https?:\/\//i.test(raw) && /^[A-Za-z0-9_-]{6,40}$/.test(raw)) {
    const shorturlInfoCode = raw.startsWith("1") ? raw : `1${raw}`;
    const shareListCode = raw.startsWith("1") ? raw.slice(1) : raw;
    return {
      shorturl: shorturlInfoCode,
      surl: shareListCode,
      canonicalUrl: `https://www.1024terabox.com/s/${shorturlInfoCode}`,
    };
  }

  let parsed;
  try {
    parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    throw new Error("Format URL TeraBox tidak valid.");
  }

  const host = parsed.hostname.toLowerCase();
  const isAllowed = ALLOWED_SHARE_DOMAINS.some(
    (d) => host === d || host.endsWith(`.${d}`)
  );
  if (!isAllowed) {
    throw new Error(
      `Domain "${parsed.hostname}" bukan domain TeraBox yang didukung.`
    );
  }

  let code = "";
  const sMatch = parsed.pathname.match(/\/s\/([^/?#]+)/i);
  if (sMatch) {
    code = sMatch[1];
  } else if (parsed.searchParams.get("surl")) {
    code = parsed.searchParams.get("surl");
  }

  if (!code) {
    throw new Error(
      "Kode share (/s/... atau ?surl=...) tidak ditemukan di URL TeraBox tersebut."
    );
  }

  const shorturlInfoCode = code.startsWith("1") ? code : `1${code}`;
  const shareListCode = code.startsWith("1") ? code.slice(1) : code;
  const pwd = parsed.searchParams.get("pwd") || "";

  return {
    shorturl: shorturlInfoCode,
    surl: shareListCode,
    pwd,
    canonicalUrl: `https://www.1024terabox.com/s/${shorturlInfoCode}`,
  };
}

export function isAllowedTeraBoxMediaUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const h = parsed.hostname.toLowerCase();
    return (
      ALLOWED_SHARE_DOMAINS.some((d) => h === d || h.endsWith(`.${d}`)) ||
      h.includes("terabox") ||
      h.includes("baidupcs") ||
      h.includes("1024tera") ||
      h.includes("nephobox") ||
      h.includes("4funbox") ||
      h.includes("mirrobox") ||
      h.includes("momerybox")
    );
  } catch {
    return false;
  }
}

export function formatBytes(bytes) {
  const b = Number(bytes);
  if (!Number.isFinite(b) || b <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(b) / Math.log(1024)));
  return `${(b / Math.pow(1024, idx)).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

async function tbFetch(url, options = {}) {
  const opts = {
    ...options,
    headers: {
      "User-Agent": DEFAULT_UA,
      Accept: "application/json, text/plain, */*",
      "Accept-Language": "en-US,en;q=0.9,id;q=0.8",
      ...(options.headers || {}),
    },
  };

  try {
    return await fetch(url, { ...opts, timeout: options.timeout || 15000 });
  } catch {
    return await fetchWithDoH(url, { ...opts, timeout: options.timeout || 15000 });
  }
}

function isChallengeText(txt) {
  if (!txt) return false;
  const lower = txt.toLowerCase();
  return (
    lower.includes("just a moment...") ||
    lower.includes("cf-challenge") ||
    lower.includes("challenges.cloudflare.com") ||
    lower.includes("enable javascript and cookies")
  );
}

function buildCookieHeader(baseCookie, extraRandsk) {
  const parts = [];
  if (baseCookie) parts.push(baseCookie.replace(/;+\s*$/, ""));
  if (extraRandsk && !String(baseCookie).includes("BDCLND=")) {
    parts.push(`BDCLND=${extraRandsk}`);
  }
  return parts.filter(Boolean).join("; ");
}

async function verifySharePassword(host, surl, pwd, cookie) {
  if (!pwd) return "";
  try {
    const verifyUrl = `https://${host}/share/verify?surl=${encodeURIComponent(surl)}&t=${Date.now()}&app_id=250528`;
    const body = new URLSearchParams({ pwd, vcode: "", vcode_str: "" }).toString();
    const res = await tbFetch(verifyUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Referer: `https://${host}/sharing/init?surl=${encodeURIComponent(surl)}`,
        Origin: `https://${host}`,
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body,
    });
    const text = await res.text();
    if (!text || text.trim().startsWith("<")) return "";
    const json = JSON.parse(text);
    if (json?.errno === 0 && json?.randsk) {
      return json.randsk;
    }
    if (json?.errno === -9 || json?.errno === -12) {
      throw new Error("Password link TeraBox salah.");
    }
  } catch (err) {
    if (err.message.includes("Password")) throw err;
  }
  return "";
}

async function fetchJsToken(host, shorturl, cookieHeader) {
  try {
    const res = await tbFetch(`https://${host}/s/${encodeURIComponent(shorturl)}`, {
      headers: {
        Accept: "text/html,application/xhtml+xml",
        ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      },
      timeout: 10000,
    });
    const html = await res.text();
    if (!html || isChallengeText(html)) return null;

    const encodedMatch = html.match(/fn%28%22([^%"]+)%22%29/);
    if (encodedMatch) return decodeURIComponent(encodedMatch[1]);

    const directMatch =
      html.match(/window\.jsToken\s*=\s*["']([^"']+)["']/) ||
      html.match(/"jsToken"\s*:\s*"([^"]+)"/) ||
      html.match(/jsToken%22%3A%22([^%"]+)/);
    if (directMatch) return decodeURIComponent(directMatch[1]);
  } catch {
    // Best-effort token extraction
  }
  return null;
}

function normalizeFileEntry(item) {
  const name = item.server_filename || item.filename || item.name || "Untitled";
  const isDir = Number(item.isdir) === 1 || Boolean(item.isDir);
  const size = Number(item.size) || 0;
  const isVideo =
    !isDir &&
    (Number(item.category) === 1 ||
      /\.(mp4|mkv|webm|mov|m4v|avi|flv|ts|m3u8|3gp)$/i.test(name));
  const isImage =
    !isDir &&
    (Number(item.category) === 3 ||
      /\.(jpg|jpeg|png|webp|gif|bmp)$/i.test(name));

  const rawThumb =
    item.thumbs?.url3 ||
    item.thumbs?.url2 ||
    item.thumbs?.url1 ||
    item.thumbs?.icon ||
    item.thumb ||
    null;

  return {
    fs_id: String(item.fs_id || item.fsid || ""),
    name,
    path: item.path || `/${name}`,
    size,
    sizeLabel: isDir ? "Folder" : formatBytes(size),
    isDir,
    isVideo,
    isImage,
    category: Number(item.category) || 0,
    thumb: rawThumb
      ? `/api/proxy/image?url=${encodeURIComponent(rawThumb)}&referer=${encodeURIComponent("https://www.1024terabox.com/")}`
      : null,
    dlink: item.dlink || null,
    md5: item.md5 || "",
  };
}

async function resolveViaExternalGateway(url, pwd, dir) {
  const endpoint = process.env.TERABOX_RESOLVER_URL;
  if (!endpoint) return null;

  const target = new URL(endpoint);
  target.searchParams.set("url", url);
  if (pwd) target.searchParams.set("pwd", pwd);
  if (dir) target.searchParams.set("dir", dir);

  const headers = { Accept: "application/json" };
  if (process.env.TERABOX_RESOLVER_KEY) {
    headers.Authorization = `Bearer ${process.env.TERABOX_RESOLVER_KEY}`;
    headers["x-api-key"] = process.env.TERABOX_RESOLVER_KEY;
  }

  const res = await fetch(target.href, { headers, signal: AbortSignal.timeout(20000) });
  if (!res.ok) {
    throw new Error(`External TeraBox resolver HTTP ${res.status}`);
  }
  const data = await res.json();
  const rawList = Array.isArray(data?.list)
    ? data.list
    : Array.isArray(data?.files)
      ? data.files
      : data?.file_name || data?.filename
        ? [data]
        : [];

  return {
    host: "external-resolver",
    files: rawList.map((f) => ({
      ...normalizeFileEntry(f),
      directStreamUrl: f.stream_url || f.m3u8 || f.dlink || f.download_link || null,
    })),
    uk: data?.uk ? String(data.uk) : "",
    shareid: data?.shareid ? String(data.shareid) : "",
    sign: data?.sign || "",
    timestamp: data?.timestamp ? String(data.timestamp) : "",
    jsToken: data?.jsToken || "",
    external: true,
  };
}

export async function resolveTeraBoxShare({ url, pwd = "", dir = "", cookie = "" }) {
  const parsed = parseTeraBoxShareInput(url);
  const effectivePwd = pwd || parsed.pwd || "";

  if (process.env.TERABOX_RESOLVER_URL) {
    try {
      const ext = await resolveViaExternalGateway(parsed.canonicalUrl, effectivePwd, dir);
      if (ext && ext.files.length > 0) {
        return {
          ...parsed,
          ...ext,
          hasCookie: Boolean(cookie),
        };
      }
    } catch (err) {
      console.warn("[TeraBox] External resolver failed, trying direct:", err.message);
    }
  }

  let lastError = "Gagal mengambil informasi link TeraBox.";
  let blocked = false;
  let needsPassword = false;

  for (const host of TERABOX_HOSTS) {
    try {
      const randsk = await verifySharePassword(host, parsed.surl, effectivePwd, cookie);
      const cookieHeader = buildCookieHeader(cookie, randsk);
      const referer = `https://${host}/s/${encodeURIComponent(parsed.shorturl)}`;

      const infoUrl = dir
        ? `https://${host}/share/list?app_id=250528&shorturl=${encodeURIComponent(parsed.surl)}&dir=${encodeURIComponent(dir)}&root=0&num=100&page=1&order=name`
        : `https://${host}/api/shorturlinfo?app_id=250528&shorturl=${encodeURIComponent(parsed.shorturl)}&root=1`;

      const [res, jsToken] = await Promise.all([
        tbFetch(infoUrl, {
          headers: {
            Referer: referer,
            Origin: `https://${host}`,
            ...(cookieHeader ? { Cookie: cookieHeader } : {}),
          },
        }),
        dir ? Promise.resolve(null) : fetchJsToken(host, parsed.shorturl, cookieHeader),
      ]);

      const text = await res.text();
      if (!text || isChallengeText(text) || text.trim().startsWith("<")) {
        blocked = true;
        lastError = `Akses ke ${host} diblokir verifikasi keamanan/Cloudflare.`;
        continue;
      }

      const json = JSON.parse(text);
      const errno = Number(json?.errno);

      if (errno === -9 || errno === -12 || errno === 2) {
        needsPassword = true;
        lastError = "Link TeraBox ini memerlukan password (extraction code).";
        break;
      }

      if (
        errno === 400141 ||
        errno === 400210 ||
        errno === 116 ||
        errno === 118 ||
        String(json?.errmsg || "").toLowerCase().includes("dragdrop")
      ) {
        blocked = true;
        lastError =
          errno === 400210 || String(json?.errmsg || "").toLowerCase().includes("dragdrop")
            ? "TeraBox meminta verifikasi slider CAPTCHA (dragdrop) karena akses berasal dari IP server/cloud."
            : cookie
              ? "Sesi cookie TeraBox kedaluwarsa atau terkena verifikasi keamanan."
              : "TeraBox meminta sesi login (cookie ndus) untuk membuka link ini.";
        continue;
      }

      if (errno !== 0 && errno !== undefined && !Array.isArray(json?.list)) {
        lastError = json?.errmsg || `TeraBox error code ${errno}`;
        continue;
      }

      const list = Array.isArray(json?.list) ? json.list : [];
      const files = list.map(normalizeFileEntry);

      return {
        ...parsed,
        host,
        uk: json?.uk ? String(json.uk) : "",
        shareid: json?.shareid ? String(json.shareid) : "",
        sign: json?.sign || "",
        timestamp: json?.timestamp ? String(json.timestamp) : "",
        randsk: randsk || "",
        jsToken: jsToken || "",
        title: json?.title || files[0]?.name || "TeraBox Share",
        files,
        hasCookie: Boolean(cookie),
      };
    } catch (err) {
      lastError = err.message;
    }
  }

  const error = new Error(lastError);
  error.blocked = blocked;
  error.needsPassword = needsPassword;
  error.needsCookie = !cookie;
  throw error;
}

export function createStreamSession({ cookie = "", randsk = "", host = "www.1024terabox.com" }) {
  const sid = crypto.randomBytes(12).toString("hex");
  STREAM_SESSIONS.set(sid, {
    cookie: buildCookieHeader(cookie, randsk),
    host,
    referer: `https://${host}/`,
    createdAt: Date.now(),
  });

  if (STREAM_SESSIONS.size > 200) {
    const oldest = STREAM_SESSIONS.keys().next().value;
    STREAM_SESSIONS.delete(oldest);
  }
  return sid;
}

export function getStreamSession(sid) {
  if (!sid) return null;
  const entry = STREAM_SESSIONS.get(sid);
  if (!entry) return null;
  if (Date.now() - entry.createdAt > SESSION_TTL_MS) {
    STREAM_SESSIONS.delete(sid);
    return null;
  }
  return entry;
}

export async function resolveTeraBoxStream({
  host = "www.1024terabox.com",
  fs_id,
  filename = "video.mp4",
  uk = "",
  shareid = "",
  sign = "",
  timestamp = "",
  jsToken = "",
  randsk = "",
  dlink = "",
  directStreamUrl = "",
  cookie = "",
}) {
  const effectiveHost = TERABOX_HOSTS.includes(host) ? host : "www.1024terabox.com";
  const cookieHeader = buildCookieHeader(cookie, randsk);
  const sid = createStreamSession({ cookie, randsk, host: effectiveHost });

  const streams = [];

  if (directStreamUrl) {
    const isHls = String(directStreamUrl).includes(".m3u8");
    streams.push({
      quality: isHls ? "HLS Stream" : "Direct Stream",
      type: isHls ? "hls" : "mp4",
      url: isHls
        ? `/api/terabox/m3u8?sid=${sid}&target=${encodeURIComponent(directStreamUrl)}`
        : `/api/terabox/media?sid=${sid}&target=${encodeURIComponent(directStreamUrl)}`,
      downloadUrl: `/api/terabox/media?sid=${sid}&download=1&filename=${encodeURIComponent(filename)}&target=${encodeURIComponent(directStreamUrl)}`,
    });
  }

  // Try official TeraBox HLS streaming playlists (fastest & avoids large file timeout on Vercel)
  if (uk && shareid && fs_id) {
    const presets = [
      { type: "M3U8_AUTO_720", label: "720p HLS" },
      { type: "M3U8_AUTO_480", label: "480p HLS" },
      { type: "M3U8_AUTO_360", label: "360p HLS" },
      { type: "M3U8_AUTO_1080", label: "1080p HLS" },
    ];

    const probeUrl = `https://${effectiveHost}/share/streaming?uk=${encodeURIComponent(uk)}&shareid=${encodeURIComponent(shareid)}&type=M3U8_AUTO_720&fid=${encodeURIComponent(fs_id)}&sign=${encodeURIComponent(sign)}&timestamp=${encodeURIComponent(timestamp)}&isplayer=1&ehps=1&app_id=250528`;

    try {
      const probeRes = await tbFetch(probeUrl, {
        headers: {
          Referer: `https://${effectiveHost}/`,
          Origin: `https://${effectiveHost}`,
          ...(cookieHeader ? { Cookie: cookieHeader } : {}),
        },
        timeout: 10000,
      });
      const probeText = await probeRes.text();
      if (probeText && probeText.includes("#EXTM3U")) {
        for (const p of presets) {
          const m3u8Target = `https://${effectiveHost}/share/streaming?uk=${encodeURIComponent(uk)}&shareid=${encodeURIComponent(shareid)}&type=${p.type}&fid=${encodeURIComponent(fs_id)}&sign=${encodeURIComponent(sign)}&timestamp=${encodeURIComponent(timestamp)}&isplayer=1&ehps=1&app_id=250528`;
          streams.push({
            quality: p.label,
            type: "hls",
            url: `/api/terabox/m3u8?sid=${sid}&target=${encodeURIComponent(m3u8Target)}`,
          });
        }
      }
    } catch {
      // HLS probe skipped, try dlink fallback below
    }
  }

  // Resolve fresh dlink via /share/download if needed
  let resolvedDlink = dlink;
  if (!resolvedDlink && uk && shareid && fs_id && sign && timestamp) {
    try {
      const dlParams = new URLSearchParams({
        app_id: "250528",
        channel: "chunlei",
        web: "1",
        sign,
        timestamp,
        shareid,
        uk,
        primaryid: shareid,
        fid_list: `[${fs_id}]`,
      });
      if (jsToken) dlParams.set("jsToken", jsToken);

      const dlUrl = `https://${effectiveHost}/share/download?${dlParams.toString()}`;
      const dlRes = await tbFetch(dlUrl, {
        headers: {
          Referer: `https://${effectiveHost}/`,
          Origin: `https://${effectiveHost}`,
          ...(cookieHeader ? { Cookie: cookieHeader } : {}),
        },
        timeout: 10000,
      });
      const dlText = await dlRes.text();
      if (dlText && !dlText.trim().startsWith("<")) {
        const dlJson = JSON.parse(dlText);
        if (dlJson?.errno === 0) {
          resolvedDlink = dlJson.dlink || dlJson.list?.[0]?.dlink || "";
        }
      }
    } catch {
      // Ignore dlink fetch failure
    }
  }

  if (resolvedDlink && isAllowedTeraBoxMediaUrl(resolvedDlink)) {
    streams.push({
      quality: "Direct MP4",
      type: "mp4",
      url: `/api/terabox/media?sid=${sid}&target=${encodeURIComponent(resolvedDlink)}`,
      downloadUrl: `/api/terabox/media?sid=${sid}&download=1&filename=${encodeURIComponent(filename)}&target=${encodeURIComponent(resolvedDlink)}`,
    });
  }

  return {
    sid,
    streams,
    needsCookie: streams.length === 0 && !cookie,
  };
}

export async function fetchTeraBoxProxyResponse(targetUrl, session, extraHeaders = {}) {
  const headers = {
    "User-Agent": DEFAULT_UA,
    Referer: session?.referer || "https://www.1024terabox.com/",
    ...(session?.cookie ? { Cookie: session.cookie } : {}),
    ...extraHeaders,
  };
  return tbFetch(targetUrl, {
    headers,
    redirect: "follow",
    timeout: 25000,
  });
}
