import { useState, useEffect, useCallback } from "react";

const STORAGE_KEY = "apicos_watch_history";
const UPDATE_EVENT = "apicos_watch_history_updated";
const MAX_ITEMS = 30;

function readHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeHistory(items) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event(UPDATE_EVENT));
  } catch {
    // ignore storage errors
  }
}

/**
 * Record an item into unified Continue Watching / Reading history.
 * Safe to call directly inside effects without subscribing to state.
 */
export function recordWatchHistory(entry) {
  if (!entry || !entry.link || !entry.title) return;
  const key = String(entry.id || entry.link);
  const current = readHistory().filter(
    (item) => String(item.id || item.link) !== key && item.link !== entry.link
  );
  const next = [
    {
      id: key,
      link: entry.link,
      title: entry.title,
      cover_url: entry.cover_url || entry.thumbnail || null,
      type: entry.type || "Video",
      source: entry.source || "ApiCos",
      progressText: entry.progressText || null,
      visitedAt: Date.now(),
    },
    ...current,
  ].slice(0, MAX_ITEMS);
  writeHistory(next);
}

export function useWatchHistory() {
  const [history, setHistory] = useState(readHistory);

  useEffect(() => {
    const sync = () => setHistory(readHistory());
    window.addEventListener(UPDATE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(UPDATE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const addHistory = useCallback((entry) => {
    recordWatchHistory(entry);
  }, []);

  const removeHistory = useCallback((idOrLink) => {
    const str = String(idOrLink);
    const next = readHistory().filter(
      (item) => String(item.id) !== str && String(item.link) !== str
    );
    writeHistory(next);
  }, []);

  const clearHistory = useCallback(() => {
    writeHistory([]);
  }, []);

  return { history, addHistory, removeHistory, clearHistory };
}
