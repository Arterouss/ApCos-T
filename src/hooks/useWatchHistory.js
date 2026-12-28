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

export function formatResumeTime(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export function getPlaybackPosition(idOrLink) {
  if (!idOrLink) return null;
  const key = String(idOrLink);
  const match = readHistory().find(
    (item) => String(item.id) === key || String(item.link) === key
  );
  if (!match || !Number.isFinite(match.lastTime) || match.lastTime < 5) {
    return null;
  }
  return {
    lastTime: match.lastTime,
    duration: Number.isFinite(match.duration) ? match.duration : 0,
    progressText: match.progressText || formatResumeTime(match.lastTime),
  };
}

export function updatePlaybackPosition(idOrLink, currentTime, duration = 0) {
  if (!idOrLink) return;
  const t = Number(currentTime);
  const d = Number(duration);
  if (!Number.isFinite(t) || t < 0) return;

  const key = String(idOrLink);
  const list = readHistory();
  const idx = list.findIndex(
    (item) => String(item.id) === key || String(item.link) === key
  );
  if (idx === -1) return;

  const finished = Number.isFinite(d) && d > 10 && t >= d - 5;
  const nextTime = finished ? 0 : Math.floor(t);
  const nextProgress = finished || nextTime < 5 ? null : formatResumeTime(nextTime);

  const updated = [...list];
  updated[idx] = {
    ...updated[idx],
    lastTime: nextTime,
    duration: Number.isFinite(d) && d > 0 ? Math.floor(d) : updated[idx].duration || 0,
    progressText: nextProgress,
    visitedAt: Date.now(),
  };
  writeHistory(updated);
}

/**
 * Record an item into unified Continue Watching / Reading history.
 * Safe to call directly inside effects without subscribing to state.
 */
export function recordWatchHistory(entry) {
  if (!entry || !entry.link || !entry.title) return;
  const key = String(entry.id || entry.link);
  const all = readHistory();
  const existing = all.find(
    (item) => String(item.id || item.link) === key || item.link === entry.link
  );
  const current = all.filter(
    (item) => String(item.id || item.link) !== key && item.link !== entry.link
  );
  const next = [
    {
      id: key,
      link: entry.link,
      title: entry.title,
      cover_url: entry.cover_url || entry.thumbnail || existing?.cover_url || null,
      type: entry.type || existing?.type || "Video",
      source: entry.source || existing?.source || "ApiCos",
      lastTime: entry.lastTime ?? existing?.lastTime ?? 0,
      duration: entry.duration ?? existing?.duration ?? 0,
      progressText: entry.progressText ?? existing?.progressText ?? null,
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
