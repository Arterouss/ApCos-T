import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Volume2,
  VolumeX,
  Download,
  ExternalLink,
  Shuffle,
  Loader2,
  Play,
  ChevronUp,
  ChevronDown,
  Flame,
  AlertCircle,
  RotateCcw,
  RotateCw,
  Gauge,
  Film,
} from "lucide-react";
import { getReelsFeed } from "../services/reelsService";
import { getJavtifulDetail } from "../services/javtifulService";
import { getOreno3dDetail, getOreno3dStream } from "../services/oreno3dService";
import FavoriteButton from "../components/FavoriteButton";
import { downloadMedia, getSafeFilename } from "../utils/downloadHelper";
import { usePortalMode } from "../context/PortalContext";

const SOURCE_FILTERS = [
  { id: "all", label: "Semua" },
  { id: "javtiful", label: "JAV HD" },
  { id: "oreno3d", label: "3D MMD" },
  { id: "rule34", label: "Rule34" },
  { id: "realbooru", label: "Realbooru" },
  { id: "coomer", label: "Coomer" },
  { id: "porn3dx", label: "Porn3dx" },
];

const SPEED_OPTIONS = [1, 1.25, 1.5, 2, 0.75];

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function ReelCard({
  item,
  index,
  isActive,
  shouldLoad,
  muted,
  onToggleMute,
  onDownload,
  downloading,
  onOpenDetail,
  onUpgradeToFull,
  onResolveOreno3d,
}) {
  const videoRef = useRef(null);
  const lastTapRef = useRef({ time: 0, side: null });
  const singleTapTimerRef = useRef(null);
  const seekFeedbackTimerRef = useRef(null);

  const [paused, setPaused] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [buffering, setBuffering] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isSeeking, setIsSeeking] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [seekBadge, setSeekBadge] = useState(null); // "-10s" | "+10s"
  const [upgradingFull, setUpgradingFull] = useState(false);
  const [resolvingOreno, setResolvingOreno] = useState(false);
  const [orenoFailed, setOrenoFailed] = useState(false);

  // Lazy-resolve Oreno3D/Iwara stream when card becomes active
  useEffect(() => {
    if (!isActive || !item.needsStreamResolve || item.videoUrl || resolvingOreno || orenoFailed) {
      return;
    }
    let cancelled = false;
    setResolvingOreno(true);
    onResolveOreno3d?.(item.id, item.oreno3dId)
      .then((ok) => {
        if (!cancelled && !ok) setOrenoFailed(true);
      })
      .catch(() => {
        if (!cancelled) setOrenoFailed(true);
      })
      .finally(() => {
        if (!cancelled) setResolvingOreno(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isActive, item.id, item.needsStreamResolve, item.oreno3dId, item.videoUrl, resolvingOreno, orenoFailed, onResolveOreno3d]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (isActive && !videoError) {
      el.playbackRate = speed;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          setPaused(true);
        });
      }
      setPaused(false);
    } else {
      el.pause();
    }
  }, [isActive, videoError, speed]);

  // Reset error & time when videoUrl changes (e.g. upgraded from preview to full HD)
  useEffect(() => {
    setVideoError(false);
    setBuffering(true);
    setCurrentTime(0);
  }, [item.videoUrl]);

  const showSeekFeedback = (label) => {
    if (seekFeedbackTimerRef.current) clearTimeout(seekFeedbackTimerRef.current);
    setSeekBadge(label);
    seekFeedbackTimerRef.current = setTimeout(() => setSeekBadge(null), 650);
  };

  const seekBy = useCallback((delta) => {
    const el = videoRef.current;
    if (!el) return;
    const maxDur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : Infinity;
    const nextTime = Math.max(0, Math.min(maxDur, (el.currentTime || 0) + delta));
    el.currentTime = nextTime;
    setCurrentTime(nextTime);
    showSeekFeedback(delta > 0 ? `+${delta}s` : `${delta}s`);
  }, []);

  const togglePlayPause = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setPaused(false);
    } else {
      el.pause();
      setPaused(true);
    }
  }, []);

  // Keyboard shortcuts while this reel is active
  useEffect(() => {
    if (!isActive) return;
    const onKey = (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        seekBy(-10);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        seekBy(10);
      } else if (e.key === " ") {
        e.preventDefault();
        togglePlayPause();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isActive, seekBy, togglePlayPause]);

  // Double-tap left/right to seek -10s/+10s, single-tap to play/pause
  const handleSurfaceClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    const side = relX < 0.35 ? "left" : relX > 0.65 ? "right" : "center";

    const now = Date.now();
    if (
      side !== "center" &&
      lastTapRef.current.side === side &&
      now - lastTapRef.current.time < 300
    ) {
      if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
      lastTapRef.current = { time: 0, side: null };
      seekBy(side === "left" ? -10 : 10);
      return;
    }

    lastTapRef.current = { time: now, side };
    if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
    singleTapTimerRef.current = setTimeout(() => {
      togglePlayPause();
    }, side === "center" ? 0 : 220);
  };

  const handleScrub = (e) => {
    const val = parseFloat(e.target.value);
    setCurrentTime(val);
    if (videoRef.current && Number.isFinite(val)) {
      videoRef.current.currentTime = val;
    }
  };

  const cycleSpeed = () => {
    setSpeed((prev) => {
      const next = SPEED_OPTIONS[(SPEED_OPTIONS.indexOf(prev) + 1) % SPEED_OPTIONS.length];
      if (videoRef.current) videoRef.current.playbackRate = next;
      return next;
    });
  };

  const handleUpgradeClick = async () => {
    if (!item.javtifulSlug || upgradingFull) return;
    setUpgradingFull(true);
    try {
      await onUpgradeToFull(item.id, item.javtifulSlug);
    } finally {
      setUpgradingFull(false);
    }
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      data-reel-index={index}
      className="relative w-full h-[100dvh] snap-start snap-always flex items-center justify-center bg-black overflow-hidden select-none"
    >
      {/* Background blurred poster for atmosphere */}
      {item.posterUrl && (
        <img
          src={item.posterUrl}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-25 scale-110 pointer-events-none"
        />
      )}

      {/* Video element */}
      {item.needsStreamResolve && !item.videoUrl ? (
        <div className="relative z-10 w-full h-full max-w-2xl flex flex-col items-center justify-center p-8 text-center">
          {item.posterUrl && (
            <img
              src={item.posterUrl}
              alt={item.title}
              className="w-full max-h-[60vh] object-contain rounded-2xl opacity-70 mb-4"
            />
          )}
          {resolvingOreno ? (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-black/70 border border-white/15 text-xs text-white">
              <Loader2 size={14} className="animate-spin text-teal-400" />
              <span>Memuat stream 3D MMD (Oreno3D/Iwara)...</span>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs text-gray-300 max-w-xs mx-auto">
                Stream langsung Oreno3D/Iwara belum tersedia. Buka halaman detail untuk opsi kualitas / tautan Iwara.
              </p>
              {item.detailLink && (
                <button
                  type="button"
                  onClick={() => onOpenDetail(item.detailLink)}
                  className="px-4 py-2 rounded-full bg-teal-500 text-black text-xs font-bold cursor-pointer"
                >
                  {item.detailLabel || "Buka di Oreno3D"}
                </button>
              )}
            </div>
          )}
        </div>
      ) : shouldLoad && !videoError ? (
        <video
          ref={videoRef}
          src={item.videoUrl}
          poster={item.posterUrl || undefined}
          loop
          playsInline
          muted={muted}
          preload={isActive ? "auto" : "metadata"}
          onClick={handleSurfaceClick}
          onLoadedMetadata={(e) => {
            const vid = e.currentTarget;
            if (Number.isFinite(vid.duration)) setDuration(vid.duration);
            vid.playbackRate = speed;
          }}
          onTimeUpdate={(e) => {
            if (!isSeeking) {
              setCurrentTime(e.currentTarget.currentTime || 0);
              if (Number.isFinite(e.currentTarget.duration)) {
                setDuration(e.currentTarget.duration);
              }
            }
          }}
          onCanPlay={() => setBuffering(false)}
          onWaiting={() => setBuffering(true)}
          onPlaying={() => setBuffering(false)}
          onError={() => {
            setBuffering(false);
            setVideoError(true);
          }}
          className="relative z-10 w-full h-full max-w-2xl object-contain cursor-pointer"
        />
      ) : videoError ? (
        <div className="relative z-10 flex flex-col items-center justify-center p-8 text-center max-w-sm space-y-3">
          <AlertCircle size={36} className="text-rose-400" />
          <p className="text-sm font-bold text-white">Video Gagal Dimuat</p>
          <p className="text-xs text-gray-400">
            Geser ke atas untuk video acak berikutnya atau buka sumber aslinya.
          </p>
          {item.detailLink && (
            <button
              type="button"
              onClick={() => onOpenDetail(item.detailLink)}
              className="px-4 py-2 rounded-full bg-rose-600 text-white text-xs font-bold cursor-pointer"
            >
              {item.detailLabel || "Buka Halaman Asli"}
            </button>
          )}
        </div>
      ) : (
        <div className="relative z-10 flex items-center justify-center">
          {item.posterUrl ? (
            <img
              src={item.posterUrl}
              alt={item.title}
              className="max-h-full max-w-full object-contain opacity-60"
            />
          ) : (
            <Loader2 size={28} className="text-rose-500 animate-spin" />
          )}
        </div>
      )}

      {/* Double-Tap Seek Ripple Badge */}
      {seekBadge && (
        <div
          className={`absolute top-1/2 -translate-y-1/2 z-30 pointer-events-none px-4 py-2.5 rounded-2xl bg-black/75 backdrop-blur-md border border-white/20 text-white font-black text-base shadow-2xl ${
            seekBadge.startsWith("-") ? "left-8 sm:left-16" : "right-8 sm:right-16"
          }`}
        >
          {seekBadge}
        </div>
      )}

      {/* Buffering Spinner */}
      {isActive && buffering && !videoError && (
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
          <div className="p-3 rounded-full bg-black/50 backdrop-blur-md">
            <Loader2 size={28} className="text-rose-400 animate-spin" />
          </div>
        </div>
      )}

      {/* Paused Play Indicator */}
      {isActive && paused && !videoError && (
        <div
          onClick={togglePlayPause}
          className="absolute inset-0 z-20 flex items-center justify-center cursor-pointer"
        >
          <div className="w-16 h-16 rounded-full bg-black/60 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-2xl">
            <Play size={28} className="text-white fill-white ml-1" />
          </div>
        </div>
      )}

      {/* Bottom Controls + Seekbar + Metadata Overlay */}
      <div className="absolute bottom-0 inset-x-0 z-20 px-4 sm:px-6 pt-12 pb-5 sm:pb-6 bg-gradient-to-t from-black via-black/75 to-transparent pointer-events-none">
        <div className="max-w-2xl mx-auto space-y-2.5">
          {/* Quick Time Jump & Speed & Full Movie Switch */}
          {!videoError && (
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pr-14 pointer-events-auto">
              <button
                type="button"
                onClick={() => seekBy(-10)}
                className="px-2.5 py-1.5 rounded-full bg-black/65 hover:bg-white/20 active:scale-95 backdrop-blur-md border border-white/15 text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer"
                title="Mundur 10 detik"
              >
                <RotateCcw size={12} /> 10s
              </button>

              <button
                type="button"
                onClick={() => seekBy(10)}
                className="px-2.5 py-1.5 rounded-full bg-black/65 hover:bg-white/20 active:scale-95 backdrop-blur-md border border-white/15 text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer"
                title="Maju 10 detik"
              >
                10s <RotateCw size={12} />
              </button>

              <button
                type="button"
                onClick={cycleSpeed}
                className="px-2.5 py-1.5 rounded-full bg-black/65 hover:bg-white/20 active:scale-95 backdrop-blur-md border border-white/15 text-[11px] font-mono font-bold text-cyan-300 flex items-center gap-1 cursor-pointer"
                title="Kecepatan Putar"
              >
                <Gauge size={12} /> {speed}x
              </button>

              {item.canLoadFull && (
                <button
                  type="button"
                  onClick={handleUpgradeClick}
                  disabled={upgradingFull}
                  className="px-3 py-1.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 hover:brightness-110 active:scale-95 text-[11px] font-black text-black flex items-center gap-1.5 cursor-pointer shadow-lg disabled:opacity-60"
                  title="Ganti klip preview ini ke film penuh HD langsung di sini"
                >
                  {upgradingFull ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Film size={12} />
                  )}
                  <span>{upgradingFull ? "Memuat Full..." : "Putar Versi Full HD"}</span>
                </button>
              )}
            </div>
          )}

          {/* Metadata */}
          <div className="pr-16 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black uppercase tracking-wider shadow">
                {item.source}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  item.isFullVideo
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                    : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                }`}
              >
                {item.isFullVideo ? "Full Video" : "Preview Klip"}
              </span>
              {item.duration && (
                <span className="px-2 py-0.5 rounded-full bg-white/15 text-gray-200 text-[10px] font-mono">
                  {item.duration}
                </span>
              )}
              {item.author && (
                <span className="text-xs font-bold text-cyan-300">{item.author}</span>
              )}
            </div>

            <h2 className="text-sm sm:text-base font-bold text-white line-clamp-2 drop-shadow">
              {item.title}
            </h2>

            {item.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {item.tags.slice(0, 4).map((t, idx) => (
                  <span
                    key={idx}
                    className="text-[10px] text-gray-300 bg-white/10 px-2 py-0.5 rounded-md"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Interactive Seekbar & Live Timestamp */}
          {!videoError && (
            <div className="pt-1 space-y-1 pointer-events-auto">
              <div className="flex items-center justify-between text-[10px] font-mono text-gray-300">
                <span>{formatTime(currentTime)}</span>
                <span>{duration > 0 ? formatTime(duration) : "--:--"}</span>
              </div>
              <div className="relative h-5 flex items-center group/seek">
                <div className="w-full h-1.5 rounded-full bg-white/20 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-amber-400"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={duration > 0 ? duration : 100}
                  step={0.5}
                  value={Math.min(currentTime, duration || 100)}
                  onMouseDown={() => setIsSeeking(true)}
                  onTouchStart={() => setIsSeeking(true)}
                  onChange={handleScrub}
                  onMouseUp={() => setIsSeeking(false)}
                  onTouchEnd={() => setIsSeeking(false)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  aria-label="Geser waktu video"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right-Side Action Stack */}
      <div className="absolute right-3 sm:right-6 bottom-28 sm:bottom-20 z-30 flex flex-col items-center gap-3.5">
        {/* Favorite */}
        <div className="flex flex-col items-center gap-1">
          <FavoriteButton
            item={{
              id: item.id,
              title: item.title,
              cover_url: item.posterUrl || item.videoUrl,
              file_url: item.rawVideoUrl || item.videoUrl,
              link: item.detailLink || "/reels",
              type: "Reels Clip",
              source: item.source,
            }}
            size={20}
            className="!p-3 !rounded-full !bg-black/55 backdrop-blur-md border border-white/15"
          />
          <span className="text-[10px] font-semibold text-gray-200 drop-shadow">Simpan</span>
        </div>

        {/* Sound Mute / Unmute */}
        <button
          type="button"
          onClick={onToggleMute}
          className="flex flex-col items-center gap-1 cursor-pointer group"
        >
          <div className="p-3 rounded-full bg-black/55 hover:bg-white/20 backdrop-blur-md border border-white/15 text-white transition-all active:scale-90">
            {muted ? (
              <VolumeX size={20} className="text-rose-400" />
            ) : (
              <Volume2 size={20} className="text-cyan-400" />
            )}
          </div>
          <span className="text-[10px] font-semibold text-gray-200 drop-shadow">
            {muted ? "Bisu" : "Suara"}
          </span>
        </button>

        {/* Download Clip */}
        <button
          type="button"
          onClick={() => onDownload(item)}
          disabled={downloading}
          className="flex flex-col items-center gap-1 cursor-pointer disabled:opacity-50"
        >
          <div className="p-3 rounded-full bg-black/55 hover:bg-white/20 backdrop-blur-md border border-white/15 text-white transition-all active:scale-90">
            {downloading ? (
              <Loader2 size={20} className="animate-spin text-cyan-400" />
            ) : (
              <Download size={20} className="text-white" />
            )}
          </div>
          <span className="text-[10px] font-semibold text-gray-200 drop-shadow">Unduh</span>
        </button>

        {/* Open Source / Full Video Page */}
        {item.detailLink && (
          <button
            type="button"
            onClick={() => onOpenDetail(item.detailLink)}
            className="flex flex-col items-center gap-1 cursor-pointer"
          >
            <div className="p-3 rounded-full bg-gradient-to-br from-rose-600 to-orange-500 text-white shadow-lg shadow-rose-600/40 transition-all active:scale-90">
              <ExternalLink size={20} />
            </div>
            <span className="text-[10px] font-bold text-amber-300 drop-shadow max-w-[64px] text-center leading-tight">
              {item.sourceKey === "javtiful" ? "Halaman" : "Buka"}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

// Cache in-memory feed & active slide index so returning via Back preserves exact reel position
let reelsSessionCache = {
  source: "all",
  items: [],
  activeIndex: 0,
};

export default function ReelsPage() {
  const navigate = useNavigate();
  const { setIsReaderOpen } = usePortalMode();

  const [source, setSource] = useState(reelsSessionCache.source || "all");
  const [items, setItems] = useState(reelsSessionCache.items || []);
  const [loading, setLoading] = useState((reelsSessionCache.items || []).length === 0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [activeIndex, setActiveIndex] = useState(reelsSessionCache.activeIndex || 0);
  const [muted, setMuted] = useState(true);
  const [downloadingId, setDownloadingId] = useState(null);

  const containerRef = useRef(null);
  const restoredScrollRef = useRef(false);

  // Sync cache continuously
  useEffect(() => {
    reelsSessionCache = { source, items, activeIndex };
  }, [source, items, activeIndex]);

  useEffect(() => {
    setIsReaderOpen(true);
    return () => setIsReaderOpen(false);
  }, [setIsReaderOpen]);

  const loadInitial = useCallback(async (selectedSource) => {
    setLoading(true);
    setActiveIndex(0);
    restoredScrollRef.current = true;
    try {
      const list = await getReelsFeed(selectedSource);
      setItems(list);
      if (containerRef.current) {
        containerRef.current.scrollTo({ top: 0, behavior: "instant" });
      }
    } catch (err) {
      console.error("Gagal memuat Reels:", err);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (loadingMore || loading) return;
    setLoadingMore(true);
    try {
      const more = await getReelsFeed(source);
      setItems((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        const unique = more.filter((x) => !seen.has(x.id));
        return [...prev, ...unique];
      });
    } catch (err) {
      console.warn("Gagal muat Reels lanjutan:", err);
    } finally {
      setLoadingMore(false);
    }
  }, [source, loadingMore, loading]);

  // Initial load ONLY when cache is empty
  useEffect(() => {
    if (items.length === 0) {
      loadInitial(source);
    } else if (!restoredScrollRef.current && containerRef.current) {
      restoredScrollRef.current = true;
      const savedIdx = reelsSessionCache.activeIndex || 0;
      const target = containerRef.current.querySelector(`[data-reel-index="${savedIdx}"]`);
      if (target) {
        target.scrollIntoView({ behavior: "instant" });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || items.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const idx = parseInt(entry.target.getAttribute("data-reel-index"), 10);
            if (!Number.isNaN(idx)) {
              setActiveIndex(idx);
              if (idx >= items.length - 3) {
                loadMore();
              }
            }
          }
        }
      },
      { root: container, threshold: 0.6 }
    );

    const children = container.querySelectorAll("[data-reel-index]");
    children.forEach((c) => observer.observe(c));

    return () => observer.disconnect();
  }, [items, loadMore]);

  const scrollToReel = useCallback(
    (idx) => {
      const container = containerRef.current;
      if (!container) return;
      const clamped = Math.max(0, Math.min(items.length - 1, idx));
      const target = container.querySelector(`[data-reel-index="${clamped}"]`);
      if (target) {
        target.scrollIntoView({ behavior: "smooth" });
      }
    },
    [items.length]
  );

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        scrollToReel(activeIndex + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        scrollToReel(activeIndex - 1);
      } else if (e.key.toLowerCase() === "m") {
        setMuted((m) => !m);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex, scrollToReel]);

  const handleUpgradeToFull = useCallback(async (itemId, slug) => {
    try {
      const detail = await getJavtifulDetail(slug);
      const fullStream = detail?.streams?.[0]?.url;
      if (fullStream) {
        setItems((prev) =>
          prev.map((it) =>
            it.id === itemId
              ? {
                  ...it,
                  videoUrl: fullStream,
                  rawVideoUrl: fullStream,
                  isFullVideo: true,
                  canLoadFull: false,
                }
              : it
          )
        );
      }
    } catch (err) {
      console.warn("Gagal upgrade ke full HD:", err.message);
    }
  }, []);

  const handleResolveOreno3d = useCallback(async (itemId, orenoId) => {
    try {
      const detail = await getOreno3dDetail(orenoId);
      if (!detail?.iwaraVideoId) return false;
      const streamRes = await getOreno3dStream(detail.iwaraVideoId);
      const first = streamRes?.rawVideoUrls?.[0];
      if (!first?.url) return false;
      const proxied = `/api/proxy?url=${encodeURIComponent(first.url)}&referer=${encodeURIComponent(
        first.referer || "https://www.iwara.tv/"
      )}`;
      setItems((prev) =>
        prev.map((it) =>
          it.id === itemId
            ? {
                ...it,
                videoUrl: proxied,
                rawVideoUrl: first.url,
                needsStreamResolve: false,
                isFullVideo: true,
              }
            : it
        )
      );
      return true;
    } catch {
      return false;
    }
  }, []);

  const handleDownload = async (item) => {
    if (!item?.videoUrl) return;
    setDownloadingId(item.id);
    const filename = getSafeFilename(
      item.title || "apicos_reel",
      item.rawVideoUrl || item.videoUrl,
      "video"
    );
    try {
      await downloadMedia(item.videoUrl, filename);
    } catch (err) {
      console.warn("Download reel fallback:", err.message);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="theme-dark relative w-full h-[100dvh] bg-black text-white overflow-hidden">
      {/* Top Floating Header */}
      <div className="fixed top-0 inset-x-0 z-40 px-3 py-3 sm:px-6 bg-gradient-to-b from-black/90 via-black/50 to-transparent pointer-events-none">
        <div className="max-w-5xl mx-auto flex flex-col gap-2.5 pointer-events-auto">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="px-3 py-2 rounded-full bg-black/60 hover:bg-white/15 backdrop-blur-md border border-white/15 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft size={15} />
              <span>Beranda</span>
            </button>

            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-rose-500/30">
              <Flame size={14} className="text-rose-500" />
              <span className="text-xs font-extrabold tracking-wide">ApiCos Reels</span>
            </div>

            <button
              type="button"
              onClick={() => loadInitial(source)}
              className="px-3 py-2 rounded-full bg-rose-600/80 hover:bg-rose-500 backdrop-blur-md text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-lg"
              title="Acak Ulang Feed"
            >
              <Shuffle size={14} />
              <span className="hidden sm:inline">Acak Lagi</span>
            </button>
          </div>

          {/* Source Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1">
            {SOURCE_FILTERS.map((f) => {
              const active = source === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    if (f.id !== source) {
                      setSource(f.id);
                      loadInitial(f.id);
                    }
                  }}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer backdrop-blur-md ${
                    active
                      ? "bg-white text-black shadow"
                      : "bg-black/55 text-gray-300 hover:text-white border border-white/15"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Desktop Quick Prev / Next Reel Arrows */}
      {items.length > 1 && (
        <div className="hidden md:flex fixed left-6 top-1/2 -translate-y-1/2 z-40 flex-col gap-3">
          <button
            type="button"
            onClick={() => scrollToReel(activeIndex - 1)}
            disabled={activeIndex <= 0}
            className="p-3 rounded-full bg-black/60 hover:bg-rose-600 disabled:opacity-25 backdrop-blur-md border border-white/15 text-white cursor-pointer transition-all"
            title="Video Sebelumnya (Panah Atas)"
          >
            <ChevronUp size={20} />
          </button>
          <button
            type="button"
            onClick={() => scrollToReel(activeIndex + 1)}
            disabled={activeIndex >= items.length - 1}
            className="p-3 rounded-full bg-black/60 hover:bg-rose-600 disabled:opacity-25 backdrop-blur-md border border-white/15 text-white cursor-pointer transition-all"
            title="Video Berikutnya (Panah Bawah)"
          >
            <ChevronDown size={20} />
          </button>
        </div>
      )}

      {/* Main Scroll-Snap Container */}
      {loading ? (
        <div className="w-full h-full flex flex-col items-center justify-center gap-3">
          <Loader2 size={40} className="text-rose-500 animate-spin" />
          <p className="text-xs font-mono uppercase tracking-widest text-gray-400">
            Mengumpulkan Video Full &amp; Klip Acak...
          </p>
        </div>
      ) : items.length === 0 ? (
        <div className="w-full h-full flex flex-col items-center justify-center gap-4 p-6 text-center">
          <AlertCircle size={40} className="text-rose-400" />
          <p className="text-sm font-bold text-white">Gagal Memuat Klip Video</p>
          <p className="text-xs text-gray-400 max-w-xs">
            Sumber yang dipilih sedang sibuk atau tidak mengembalikan video.
          </p>
          <button
            type="button"
            onClick={() => loadInitial(source)}
            className="px-5 py-2.5 rounded-full bg-rose-600 text-white text-xs font-bold cursor-pointer"
          >
            Coba Acak Lagi
          </button>
        </div>
      ) : (
        <div
          ref={containerRef}
          className="w-full h-full overflow-y-scroll snap-y snap-mandatory scrollbar-none"
        >
          {items.map((item, idx) => (
            <ReelCard
              key={item.id + "-" + idx}
              item={item}
              index={idx}
              isActive={idx === activeIndex}
              shouldLoad={Math.abs(idx - activeIndex) <= 1}
              muted={muted}
              onToggleMute={() => setMuted((m) => !m)}
              onDownload={handleDownload}
              downloading={downloadingId === item.id}
              onOpenDetail={(link) => navigate(link)}
              onUpgradeToFull={handleUpgradeToFull}
              onResolveOreno3d={handleResolveOreno3d}
            />
          ))}
        </div>
      )}
    </div>
  );
}
