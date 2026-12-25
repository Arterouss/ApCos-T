import React, { useEffect, useState, useCallback } from "react";
import {
  RotateCcw,
  RotateCw,
  Gauge,
  PictureInPicture2,
  Maximize,
} from "lucide-react";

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
