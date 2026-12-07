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
  Pause,
  ChevronUp,
  ChevronDown,
  Flame,
  AlertCircle,
} from "lucide-react";
import { getReelsFeed } from "../services/reelsService";
import FavoriteButton from "../components/FavoriteButton";
import { downloadMedia, getSafeFilename } from "../utils/downloadHelper";
import { usePortalMode } from "../context/PortalContext";

const SOURCE_FILTERS = [
  { id: "all", label: "Semua" },
  { id: "javtiful", label: "JAV Klip" },
  { id: "rule34", label: "Rule34" },
  { id: "realbooru", label: "Realbooru" },
  { id: "coomer", label: "Coomer" },
  { id: "porn3dx", label: "Porn3dx" },
];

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
}) {
  const videoRef = useRef(null);
  const [paused, setPaused] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [buffering, setBuffering] = useState(true);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (isActive && !videoError) {
      el.currentTime = 0;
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
  }, [isActive, videoError]);

  const handleTapVideo = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setPaused(false);
    } else {
      el.pause();
      setPaused(true);
    }
  };

  return (
    <div
      data-reel-index={index}
      className="relative w-full h-[100dvh] snap-start snap-always flex items-center justify-center bg-black overflow-hidden select-none"
    >
      {/* Background blurred poster for atmosphere on portrait/landscape mismatch */}
      {item.posterUrl && (
        <img
          src={item.posterUrl}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-25 scale-110 pointer-events-none"
        />
      )}

      {/* Video element (only mounted when within 1 slide of active view) */}
      {shouldLoad && !videoError ? (
        <video
          ref={videoRef}
          src={item.videoUrl}
          poster={item.posterUrl || undefined}
          loop
          playsInline
          muted={muted}
          preload={isActive ? "auto" : "metadata"}
          onClick={handleTapVideo}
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
          <p className="text-sm font-bold text-white">Klip Gagal Dimuat</p>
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
          onClick={handleTapVideo}
          className="absolute inset-0 z-20 flex items-center justify-center cursor-pointer"
        >
          <div className="w-16 h-16 rounded-full bg-black/60 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-2xl">
            <Play size={28} className="text-white fill-white ml-1" />
          </div>
        </div>
      )}

      {/* Bottom Gradient & Metadata */}
      <div className="absolute bottom-0 inset-x-0 z-20 p-4 sm:p-6 pb-8 sm:pb-8 bg-gradient-to-t from-black/95 via-black/55 to-transparent pointer-events-none">
        <div className="max-w-2xl mx-auto pr-16 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black uppercase tracking-wider shadow">
              {item.source}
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
      </div>

      {/* Right-Side Action Stack */}
      <div className="absolute right-3 sm:right-6 bottom-24 sm:bottom-16 z-30 flex flex-col items-center gap-4">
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
            {muted ? <VolumeX size={20} className="text-rose-400" /> : <Volume2 size={20} className="text-cyan-400" />}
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

        {/* Open Source / Full Video */}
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
              {item.sourceKey === "javtiful" ? "Full HD" : "Buka"}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

export default function ReelsPage() {
  const navigate = useNavigate();
  const { setIsReaderOpen } = usePortalMode();

  const [source, setSource] = useState("all");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [downloadingId, setDownloadingId] = useState(null);

  const containerRef = useRef(null);

  // Hide bottom bar & desktop sidebar padding for full-bleed Reels viewport
  useEffect(() => {
    setIsReaderOpen(true);
    return () => setIsReaderOpen(false);
  }, [setIsReaderOpen]);

  const loadInitial = useCallback(async (selectedSource) => {
    setLoading(true);
    setActiveIndex(0);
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

  useEffect(() => {
    loadInitial(source);
  }, [source, loadInitial]);

  // Track visible slide using IntersectionObserver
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

  // Desktop ArrowUp / ArrowDown navigation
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

  const handleDownload = async (item) => {
    if (!item?.videoUrl) return;
    setDownloadingId(item.id);
    const filename = getSafeFilename(item.title || "apicos_reel", item.rawVideoUrl || item.videoUrl, "video");
    try {
      await downloadMedia(item.videoUrl, filename);
    } catch (err) {
      console.warn("Download reel fallback:", err.message);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="relative w-full h-[100dvh] bg-black text-white overflow-hidden">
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
                  onClick={() => setSource(f.id)}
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
            Mengumpulkan Video Acak...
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
            />
          ))}
        </div>
      )}
    </div>
  );
}
