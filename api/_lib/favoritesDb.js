import { connectDB } from "./telegramDb.js";

const COLLECTION = "user_favorites";
const DEFAULT_SYNC_KEY = "apicos-main";

export function sanitizeSyncKey(rawKey) {
  if (!rawKey || typeof rawKey !== "string") return DEFAULT_SYNC_KEY;
  const cleaned = rawKey
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 48);
  return cleaned || DEFAULT_SYNC_KEY;
}

function getItemKey(item) {
  if (!item) return null;
  return String(item.id || item.link || item.slug || "");
}

export function mergeFavoritesLists(primary = [], secondary = []) {
  const map = new Map();
  for (const item of [...primary, ...secondary]) {
    const key = getItemKey(item);
    if (!key) continue;
    if (!map.has(key)) {
      map.set(key, {
        ...item,
        id: item.id || item.link,
        cover_url: item.cover_url || item.thumbnail || item.poster || null,
        addedAt: item.addedAt || Date.now(),
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
}

export async function getCloudFavorites(rawKey) {
  const syncKey = sanitizeSyncKey(rawKey);
  const db = await connectDB();
  const doc = await db.collection(COLLECTION).findOne({ syncKey });
  return {
    syncKey,
    favorites: Array.isArray(doc?.favorites) ? doc.favorites : [],
    updatedAt: doc?.updatedAt || 0,
  };
}

export async function saveCloudFavorites(rawKey, incomingFavorites = [], mode = "replace") {
  const syncKey = sanitizeSyncKey(rawKey);
  const db = await connectDB();
  const col = db.collection(COLLECTION);

  const sanitizedIncoming = Array.isArray(incomingFavorites)
    ? incomingFavorites.slice(0, 1000)
    : [];

  let finalFavorites = sanitizedIncoming;
  if (mode === "merge") {
    const existing = await col.findOne({ syncKey });
    finalFavorites = mergeFavoritesLists(
      sanitizedIncoming,
      Array.isArray(existing?.favorites) ? existing.favorites : []
    );
  }

  const updatedAt = Date.now();
  await col.updateOne(
    { syncKey },
    {
      $set: {
        syncKey,
        favorites: finalFavorites,
        updatedAt,
      },
    },
    { upsert: true }
  );

  return {
    syncKey,
    favorites: finalFavorites,
    updatedAt,
  };
}
