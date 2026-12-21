import { useState, useEffect, useCallback } from "react";
import axios from "axios";

const STORAGE_KEY = "apicos_favorites";
const FOLDERS_KEY = "apicos_favorite_folders";
const SYNC_KEY_STORAGE = "apicos_favorites_sync_key";
const SYNC_TS_STORAGE = "apicos_favorites_updated_at";
const DEFAULT_SYNC_KEY = "apicos-main";

let initialSyncStarted = false;
let currentSyncState = { status: "idle", lastSyncedAt: null };

function getStoredFolders() {
  try {
    const raw = JSON.parse(localStorage.getItem(FOLDERS_KEY) || "[]");
    return Array.isArray(raw) ? raw.filter((s) => typeof s === "string" && s.trim()) : [];
  } catch {
    return [];
  }
}

function writeLocalFolders(folders) {
  try {
    const cleaned = Array.from(new Set(folders.map((f) => String(f || "").trim()).filter(Boolean)));
    localStorage.setItem(FOLDERS_KEY, JSON.stringify(cleaned));
    window.dispatchEvent(new Event("apicos_favorites_updated"));
    return cleaned;
  } catch {
    return [];
  }
}

function getStoredFavorites() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch (e) {
    console.error("Gagal memuat favorit:", e);
    return [];
  }
}

function getStoredSyncKey() {
  try {
    return localStorage.getItem(SYNC_KEY_STORAGE) || DEFAULT_SYNC_KEY;
  } catch {
    return DEFAULT_SYNC_KEY;
  }
}

function getStoredTimestamp() {
  try {
    return parseInt(localStorage.getItem(SYNC_TS_STORAGE) || "0", 10) || 0;
  } catch {
    return 0;
  }
}

function notifySyncState(status, lastSyncedAt = currentSyncState.lastSyncedAt) {
  currentSyncState = { status, lastSyncedAt };
  window.dispatchEvent(new CustomEvent("apicos_favorites_sync_state", { detail: currentSyncState }));
}

function writeLocalFavorites(newList, updatedAt = Date.now()) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newList));
    localStorage.setItem(SYNC_TS_STORAGE, String(updatedAt));
    window.dispatchEvent(new Event("apicos_favorites_updated"));
  } catch (e) {
    console.error("Gagal menyimpan favorit:", e);
  }
}

async function pushFavoritesToCloud(list, mode = "replace", keyOverride = null) {
  const syncKey = keyOverride || getStoredSyncKey();
  notifySyncState("syncing");
  try {
    const res = await axios.post("/api/favorites/sync", {
      syncKey,
      favorites: list,
      mode,
    });
    if (res.data?.success) {
      const serverList = Array.isArray(res.data.favorites) ? res.data.favorites : list;
      const serverTs = res.data.updatedAt || Date.now();
      if (mode === "merge") {
        writeLocalFavorites(serverList, serverTs);
      } else {
        localStorage.setItem(SYNC_TS_STORAGE, String(serverTs));
      }
      notifySyncState("synced", serverTs);
      return serverList;
    }
  } catch (err) {
    console.warn("[Favorites Cloud Sync] Gagal push ke cloud:", err.message);
    notifySyncState("error");
  }
  return list;
}

async function pullOrMergeFromCloud(keyOverride = null, forceMerge = false) {
  const syncKey = keyOverride || getStoredSyncKey();
  notifySyncState("syncing");
  try {
    const res = await axios.get(`/api/favorites/sync?key=${encodeURIComponent(syncKey)}`);
    if (!res.data?.success) {
      notifySyncState("error");
      return getStoredFavorites();
    }

    const remoteList = Array.isArray(res.data.favorites) ? res.data.favorites : [];
    const remoteTs = res.data.updatedAt || 0;
    const localList = getStoredFavorites();
    const localTs = getStoredTimestamp();

    // Jika lokal punya item yang belum pernah tersync (localTs === 0) atau diminta merge eksplisit,
    // gabungkan keduanya ke cloud agar tidak ada data lokal yang hilang.
    if (forceMerge || (localList.length > 0 && localTs === 0)) {
      return await pushFavoritesToCloud(localList, "merge", syncKey);
    }

    // Jika cloud lebih baru (atau lokal kosong), gunakan data cloud
    if (remoteTs > localTs || (localList.length === 0 && remoteList.length > 0)) {
      writeLocalFavorites(remoteList, remoteTs || Date.now());
      notifySyncState("synced", remoteTs || Date.now());
      return remoteList;
    }

    // Jika lokal lebih baru daripada cloud, dorong data lokal ke cloud
    if (localTs > remoteTs && localList.length >= 0) {
      return await pushFavoritesToCloud(localList, "replace", syncKey);
    }

    notifySyncState("synced", remoteTs || localTs || Date.now());
    return localList;
  } catch (err) {
    console.warn("[Favorites Cloud Sync] Gagal memuat dari cloud:", err.message);
    notifySyncState("error");
    return getStoredFavorites();
  }
}

export function useFavorites() {
  const [favorites, setFavorites] = useState(getStoredFavorites);
  const [customFolders, setCustomFolders] = useState(getStoredFolders);
  const [syncKey, setSyncKeyState] = useState(getStoredSyncKey);
  const [syncState, setSyncState] = useState(currentSyncState);

  // Sync state across components, browser tabs, and cloud on first mount
  useEffect(() => {
    const handleUpdate = () => {
      setFavorites(getStoredFavorites());
      setCustomFolders(getStoredFolders());
      setSyncKeyState(getStoredSyncKey());
    };
    const handleSyncEvent = (e) => {
      setSyncState(e.detail || currentSyncState);
    };

    window.addEventListener("apicos_favorites_updated", handleUpdate);
    window.addEventListener("apicos_favorites_sync_state", handleSyncEvent);
    window.addEventListener("storage", handleUpdate);

    if (!initialSyncStarted) {
      initialSyncStarted = true;
      pullOrMergeFromCloud();
    }

    return () => {
      window.removeEventListener("apicos_favorites_updated", handleUpdate);
      window.removeEventListener("apicos_favorites_sync_state", handleSyncEvent);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  const saveFavorites = useCallback((newList) => {
    const now = Date.now();
    writeLocalFavorites(newList, now);
    setFavorites(newList);
    pushFavoritesToCloud(newList, "replace");
  }, []);

  const syncNow = useCallback(async (customKey = null) => {
    if (customKey && typeof customKey === "string") {
      const cleaned = customKey.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "") || DEFAULT_SYNC_KEY;
      localStorage.setItem(SYNC_KEY_STORAGE, cleaned);
      setSyncKeyState(cleaned);
      return pullOrMergeFromCloud(cleaned, true);
    }
    return pullOrMergeFromCloud(null, true);
  }, []);

  const isFavorite = useCallback(
    (idOrLink) => {
      if (!idOrLink) return false;
      const str = String(idOrLink);
      return favorites.some(
        (f) =>
          String(f.id) === str ||
          String(f.link) === str ||
          (f.slug && String(f.slug) === str)
      );
    },
    [favorites]
  );

  const addFavorite = useCallback((item) => {
    if (!item) return;
    const current = getStoredFavorites();
    const idKey = item.id ? String(item.id) : null;
    const linkKey = item.link ? String(item.link) : null;

    const exists = current.some(
      (f) =>
        (idKey && String(f.id) === idKey) ||
        (linkKey && String(f.link) === linkKey)
    );

    if (!exists) {
      const newItem = {
        ...item,
        id: item.id || item.link,
        cover_url: item.cover_url || item.thumbnail || item.poster || null,
        addedAt: Date.now(),
      };
      saveFavorites([newItem, ...current]);
    }
  }, [saveFavorites]);

  const removeFavorite = useCallback((idOrLink) => {
    if (!idOrLink) return;
    const str = String(idOrLink);
    const current = getStoredFavorites();
    const filtered = current.filter(
      (f) =>
        String(f.id) !== str &&
        String(f.link) !== str &&
        (!f.slug || String(f.slug) !== str)
    );
    saveFavorites(filtered);
  }, [saveFavorites]);

  const toggleFavorite = useCallback((item) => {
    if (!item) return;
    const idKey = item.id ? String(item.id) : null;
    const linkKey = item.link ? String(item.link) : null;
    const current = getStoredFavorites();

    const exists = current.some(
      (f) =>
        (idKey && String(f.id) === idKey) ||
        (linkKey && String(f.link) === linkKey)
    );

    if (exists) {
      const filtered = current.filter(
        (f) =>
          (!idKey || String(f.id) !== idKey) &&
          (!linkKey || String(f.link) !== linkKey)
      );
      saveFavorites(filtered);
    } else {
      const newItem = {
        ...item,
        id: item.id || item.link,
        cover_url: item.cover_url || item.thumbnail || item.poster || null,
        addedAt: Date.now(),
      };
      saveFavorites([newItem, ...current]);
    }
  }, [saveFavorites]);

  const importFavorites = useCallback((newItems) => {
    if (!Array.isArray(newItems) || newItems.length === 0) return 0;
    const current = getStoredFavorites();
    const existingIds = new Set(
      current.map((f) => String(f.id || f.link || f.slug)).filter(Boolean)
    );

    let addedCount = 0;
    const itemsToAdd = [];

    for (const item of newItems) {
      if (!item) continue;
      const key = String(item.id || item.link || item.slug || "");
      if (!key || !existingIds.has(key)) {
        if (key) existingIds.add(key);
        itemsToAdd.push({
          ...item,
          id: item.id || item.link,
          cover_url: item.cover_url || item.thumbnail || item.poster || null,
          addedAt: item.addedAt || Date.now(),
        });
        addedCount++;
      }
    }

    if (addedCount > 0) {
      saveFavorites([...itemsToAdd, ...current]);
    }
    return addedCount;
  }, [saveFavorites]);

  const folders = Array.from(
    new Set([
      ...customFolders,
      ...favorites.map((f) => (typeof f?.folder === "string" ? f.folder.trim() : "")).filter(Boolean),
    ])
  );

  const createFolder = useCallback((name) => {
    const trimmed = String(name || "").trim().slice(0, 32);
    if (!trimmed) return false;
    const next = writeLocalFolders([...getStoredFolders(), trimmed]);
    setCustomFolders(next);
    return true;
  }, []);

  const deleteFolder = useCallback((name) => {
    const target = String(name || "").trim();
    if (!target) return;
    const nextFolders = writeLocalFolders(getStoredFolders().filter((f) => f !== target));
    setCustomFolders(nextFolders);
    const current = getStoredFavorites();
    let changed = false;
    const updated = current.map((f) => {
      if (f.folder === target) {
        changed = true;
        const copy = { ...f };
        delete copy.folder;
        return copy;
      }
      return f;
    });
    if (changed) saveFavorites(updated);
  }, [saveFavorites]);

  const setFavoriteFolder = useCallback((idOrLink, folderName) => {
    const str = String(idOrLink || "");
    if (!str) return;
    const cleaned = String(folderName || "").trim();
    if (cleaned) {
      const nextFolders = writeLocalFolders([...getStoredFolders(), cleaned]);
      setCustomFolders(nextFolders);
    }
    const updated = getStoredFavorites().map((f) => {
      const matches =
        String(f.id) === str ||
        String(f.link) === str ||
        (f.slug && String(f.slug) === str);
      if (!matches) return f;
      if (!cleaned) {
        const copy = { ...f };
        delete copy.folder;
        return copy;
      }
      return { ...f, folder: cleaned };
    });
    saveFavorites(updated);
  }, [saveFavorites]);

  return {
    favorites,
    folders,
    createFolder,
    deleteFolder,
    setFavoriteFolder,
    addFavorite,
    removeFavorite,
    isFavorite,
    toggleFavorite,
    importFavorites,
    syncKey,
    syncStatus: syncState.status,
    lastSyncedAt: syncState.lastSyncedAt,
    syncNow,
  };
}
