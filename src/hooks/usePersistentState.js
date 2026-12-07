import { useState, useEffect, useRef } from "react";

// In-memory feed cache so returning from a detail/watch page renders 0ms without losing list or scroll
const PAGE_DATA_CACHE = new Map();

export function getCachedFeed(key) {
  return PAGE_DATA_CACHE.get(key) || null;
}

export function setCachedFeed(key, data) {
  if (!key) return;
  if (PAGE_DATA_CACHE.size > 60) {
    const firstKey = PAGE_DATA_CACHE.keys().next().value;
    PAGE_DATA_CACHE.delete(firstKey);
  }
  PAGE_DATA_CACHE.set(key, data);
}

/**
 * usePersistentState - menyimpan state ke sessionStorage
 * agar saat user kembali ke halaman, filter/halaman tidak di-reset dari awal.
 */
export function usePersistentState(key, defaultValue) {
  const [state, setState] = useState(() => {
    try {
      const saved = sessionStorage.getItem(key);
      return saved !== null ? JSON.parse(saved) : defaultValue;
    } catch {
      return defaultValue;
    }
  });

  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(state));
    } catch {
      // Storage penuh, abaikan
    }
  }, [key, state]);

  return [state, setState];
}

/**
 * Simpan & pulihkan posisi scroll secara akurat setelah konten selesai dimuat.
 */
export function resetScrollFor(key) {
  try {
    sessionStorage.setItem("scroll_" + key, "0");
  } catch {
    // ignore
  }
}

export function useScrollRestoration(key, isReady = true) {
  const storageKey = "scroll_" + key;
  const restoredRef = useRef(false);

  // Restore scroll as soon as data/DOM is ready
  useEffect(() => {
    if (!isReady || restoredRef.current) return;
    restoredRef.current = true;
    try {
      const saved = sessionStorage.getItem(storageKey);
      const pos = saved ? parseInt(saved, 10) : 0;
      if (pos > 0) {
        requestAnimationFrame(() => {
          setTimeout(() => {
            window.scrollTo({ top: pos, behavior: "instant" });
          }, 30);
        });
      }
    } catch {
      // ignore
    }
  }, [isReady, storageKey]);

  // Continuously save scroll position once restored (never overwrite with 0 during initial loading)
  useEffect(() => {
    let ticking = false;
    const savePos = () => {
      if (!restoredRef.current) return;
      try {
        sessionStorage.setItem(storageKey, String(window.scrollY));
      } catch {
        // ignore
      }
    };

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        savePos();
        ticking = false;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      savePos();
    };
  }, [storageKey]);
}
