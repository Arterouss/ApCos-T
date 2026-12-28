// ApiCos Service Worker v2 — Cache-First static assets + Network-First HTML + Offline Fallback
const STATIC_CACHE = "apicos-static-v2";
const RUNTIME_CACHE = "apicos-runtime-v2";
const MAX_RUNTIME_ENTRIES = 80;

const OFFLINE_HTML = `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>Offline — ApiCos</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #0a0a0f;
      color: #f4f4f8;
      font-family: system-ui, -apple-system, sans-serif;
      padding: 24px;
    }
    .card {
      max-width: 380px;
      width: 100%;
      background: #13131b;
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 24px;
      padding: 28px;
      text-align: center;
    }
    h1 { font-size: 1.25rem; margin-bottom: 8px; }
    p { font-size: 0.875rem; color: #a1a1aa; line-height: 1.5; margin-bottom: 20px; }
    button {
      background: #8b5cf6;
      color: #fff;
      border: 0;
      border-radius: 999px;
      padding: 10px 22px;
      font-weight: 700;
      font-size: 0.875rem;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <div class="card">
    <h1>Koneksi Terputus</h1>
    <p>Kamu sedang offline. Periksa jaringan internetmu lalu coba muat ulang halaman ini.</p>
    <button onclick="location.reload()">Coba Muat Ulang</button>
  </div>
</body>
</html>`;

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  const toDelete = keys.slice(0, keys.length - maxEntries);
  await Promise.all(toDelete.map((k) => cache.delete(k)));
}

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/assets/") ||
    /\.(js|css|png|jpg|jpeg|webp|svg|ico|woff2?|ttf)$/i.test(url.pathname)
  );
}

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== STATIC_CACHE && k !== RUNTIME_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  // Only handle same-origin non-API, non-media requests
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith("/api/") ||
    /\.(mp4|m3u8|webm|ts|m4s)$/i.test(url.pathname)
  ) {
    return;
  }

  // 1. Navigation (HTML): Network-first with cached shell / offline fallback
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(RUNTIME_CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = (await caches.match(req)) || (await caches.match("/"));
          if (cached) return cached;
          return new Response(OFFLINE_HTML, {
            headers: { "Content-Type": "text/html; charset=utf-8" },
          });
        })
    );
    return;
  }

  // 2. Hashed static assets: Cache-first with background trim
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.status === 200 && res.type === "basic") {
            const copy = res.clone();
            caches
              .open(STATIC_CACHE)
              .then((c) => c.put(req, copy))
              .then(() => trimCache(STATIC_CACHE, MAX_RUNTIME_ENTRIES));
          }
          return res;
        });
      })
    );
    return;
  }

  // 3. Other GET requests: Network-first with bounded runtime cache
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const copy = res.clone();
          caches
            .open(RUNTIME_CACHE)
            .then((c) => c.put(req, copy))
            .then(() => trimCache(RUNTIME_CACHE, MAX_RUNTIME_ENTRIES));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
