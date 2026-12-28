import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  RotateCcw,
  RotateCw,
  Gauge,
  PictureInPicture2,
  Maximize,
  History,
  X,
} from "lucide-react";
import {
  formatResumeTime,
  getPlaybackPosition,
  updatePlaybackPosition,
} from "../../hooks/useWatchHistory";

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export function useVideoShortcuts(videoRef, enabled = true) {
  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      const el = videoRef.current;
      if (!el) return;

      if (e.key === " " || e.code === "Space") {
        e.preventDefault();
        if (el.paused) el.play().catch(() => {});
        else el.pause();
      } else if (e.key === "ArrowLeft") {
        el.currentTime = Math.max(0, (el.currentTime || 0) - 10);
      } else if (e.key === "ArrowRight") {
        el.currentTime = Math.min(el.duration || Infinity, (el.currentTime || 0) + 10);
      } else if (e.key.toLowerCase() === "m") {
        el.muted = !el.muted;
      } else if (e.key.toLowerCase() === "f") {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        } else if (el.requestFullscreen) {
          el.requestFullscreen().catch(() => {});
        } else if (el.webkitEnterFullscreen) {
          el.webkitEnterFullscreen();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [videoRef, enabled]);
}

export function useVideoResume(videoRef, historyId, enabled = true) {
  const [resumeAt, setResumeAt] = useState(null);
  const lastSavedRef = useRef(0);

  useEffect(() => {
    if (!enabled || !historyId) {
      setResumeAt(null);
      return;
    }
    const saved = getPlaybackPosition(historyId);
    setResumeAt(saved?.lastTime >= 5 ? saved.lastTime : null);
    lastSavedRef.current = 0;
  }, [historyId, enabled]);

  useEffect(() => {
    if (!enabled || !historyId) return;
    const el = videoRef.current;
    if (!el) return;

    const saveNow = (force = false) => {
      const now = Date.now();
      if (!force && now - lastSavedRef.current < 3000) return;
      const t = el.currentTime || 0;
      const d = Number.isFinite(el.duration) ? el.duration : 0;
      if (t >= 5) {
        lastSavedRef.current = now;
        updatePlaybackPosition(historyId, t, d);
      }
    };

    const onTimeUpdate = () => saveNow(false);
    const onPause = () => saveNow(true);
    const onEnded = () => updatePlaybackPosition(historyId, el.duration || 0, el.duration || 0);
    const onBeforeUnload = () => saveNow(true);

    el.addEventListener("timeupdate", onTimeUpdate);
    el.addEventListener("pause", onPause);
    el.addEventListener("ended", onEnded);
    window.addEventListener("beforeunload", onBeforeUnload);

    return () => {
      saveNow(true);
      el.removeEventListener("timeupdate", onTimeUpdate);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("ended", onEnded);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [videoRef, historyId, enabled]);

  const resumePlayback = useCallback(() => {
    const el = videoRef.current;
    if (!el || !resumeAt) return;
    try {
      el.currentTime = resumeAt;
      el.play().catch(() => {});
    } catch {
      // ignore seek before metadata
    }
    setResumeAt(null);
  }, [videoRef, resumeAt]);

  const dismissResume = useCallback(() => {
    setResumeAt(null);
  }, []);

  return { resumeAt, resumePlayback, dismissResume };
}

export function ResumePromptBanner({ resumeAt, onResume, onDismiss }) {
  if (!resumeAt || resumeAt < 5) return null;

  return (
    <div className="px-4 py-2.5 bg-indigo-950/75 border-t border-indigo-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
      <span className="inline-flex items-center gap-2 text-indigo-100 font-medium">
        <History size={14} className="text-indigo-300 shrink-0" />
        Lanjutkan tontonan dari <strong className="font-mono text-white">{formatResumeTime(resumeAt)}</strong>?
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onResume}
          className="px-3 py-1 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-bold transition-colors cursor-pointer"
        >
          Lanjutkan
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Mulai dari awal"
          className="p-1 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 cursor-pointer"
          title="Mulai dari awal"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}

export default function PlayerControlsBar({ videoRef }) {
  const [speed, setSpeed] = useState(1);

  const seekBy = useCallback(
    (delta) => {
      const el = videoRef.current;
      if (!el) return;
      el.currentTime = Math.max(0, Math.min(el.duration || Infinity, (el.currentTime || 0) + delta));
    },
    [videoRef]
  );

  const cycleSpeed = useCallback(() => {
    setSpeed((prev) => {
      const idx = SPEEDS.indexOf(prev);
      const next = SPEEDS[(idx + 1) % SPEEDS.length];
      if (videoRef.current) videoRef.current.playbackRate = next;
      return next;
    });
  }, [videoRef]);

  const togglePiP = useCallback(async () => {
    const el = videoRef.current;
    if (!el) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (el.requestPictureInPicture) {
        await el.requestPictureInPicture();
      }
    } catch {
      // PiP not supported or denied
    }
  }, [videoRef]);

  const toggleFullscreen = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    } else if (el.webkitEnterFullscreen) {
      el.webkitEnterFullscreen();
    }
  }, [videoRef]);

  const canPiP = typeof document !== "undefined" && Boolean(document.pictureInPictureEnabled);

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={() => seekBy(-10)}
        title="Mundur 10 detik (←)"
        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-gray-200 font-semibold inline-flex items-center gap-1 cursor-pointer"
      >
        <RotateCcw size={12} /> 10s
      </button>
      <button
        type="button"
        onClick={() => seekBy(10)}
        title="Maju 10 detik (→)"
        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-gray-200 font-semibold inline-flex items-center gap-1 cursor-pointer"
      >
        10s <RotateCw size={12} />
      </button>
      <button
        type="button"
        onClick={cycleSpeed}
        title="Kecepatan putar"
        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-gray-200 font-semibold inline-flex items-center gap-1 cursor-pointer font-mono"
      >
        <Gauge size={12} /> {speed}x
      </button>
      {canPiP && (
        <button
          type="button"
          onClick={togglePiP}
          title="Picture-in-Picture"
          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-gray-200 cursor-pointer"
        >
          <PictureInPicture2 size={13} />
        </button>
      )}
      <button
        type="button"
        onClick={toggleFullscreen}
        title="Layar penuh (F)"
        className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-gray-200 cursor-pointer"
      >
        <Maximize size={13} />
      </button>
    </div>
  );
}
