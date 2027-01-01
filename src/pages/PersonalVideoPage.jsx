import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import {
  Film,
  Loader2,
  AlertCircle,
  X,
  Play,
  Clock,
  HardDrive,
  Check,
  Database,
  RefreshCw,
  Trash2,
  ExternalLink,
  Download,
  Plus,
  Search,
  FolderPlus,
  Lock,
  KeyRound,
  EyeOff,
  SkipBack,
  SkipForward,
  RotateCcw,
  RotateCw,
  Maximize,
  Gauge,
  ListVideo,
  Smartphone,
} from "lucide-react";
import { useVault } from "../context/VaultContext";
import { usePortalMode } from "../context/PortalContext";
import VaultPinGate, { ChangePinModal } from "../components/VaultPinGate";
import { usePersistentState, useScrollRestoration } from "../hooks/usePersistentState";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";

const STORAGE_KEY = "apicos_drive_folder_links";
const PROGRESS_KEY = "apicos_drive_progress";

function loadAllProgress() {
  try {
    return JSON.parse(localStorage.getItem(PROGRESS_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveVideoProgress(videoId, currentTime, duration) {
  if (!videoId || !duration || duration < 10) return;
  try {
    const map = loadAllProgress();
    map[videoId] = {
      time: Math.floor(currentTime),
      duration: Math.floor(duration),
      updatedAt: Date.now(),
    };
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function formatSeconds(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

function PersonalVideoVault() {
  const { lockVault, activateCamouflage } = useVault();
  const { setIsReaderOpen } = usePortalMode();

  const [showChangePin, setShowChangePin] = useState(false);
  const [pinToast, setPinToast] = useState(null);
  const [folderLinks, setFolderLinks] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
      const legacy = localStorage.getItem("apicos_drive_folder_link");
      return legacy ? [legacy] : [];
    } catch {
      return [];
    }
  });

  const [inputLink, setInputLink] = useState("");
  const [videos, setVideos] = useState([]);
  const [folderStats, setFolderStats] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState(null);
  const [saveError, setSaveError] = useState(null);

  const [playingVideo, setPlayingVideo] = useState(null);
  const [playerMode, setPlayerMode] = useState("native"); // "native" | "embed"
  const [isPlayerLoading, setIsPlayerLoading] = useState(true);
  const [nativeErrorNote, setNativeErrorNote] = useState(null);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [progressMap, setProgressMap] = useState(loadAllProgress);

  const [showManageModal, setShowManageModal] = useState(false);
  const [activeDriveFilter, setActiveDriveFilter] = usePersistentState("pv_drive_filter", "all");
  const [searchQuery, setSearchQuery] = usePersistentState("pv_search", "");
  const [sortBy, setSortBy] = usePersistentState("pv_sort", "newest"); // "newest" | "name" | "longest"

  useScrollRestoration("personal_video", !loading);

  const videoRef = useRef(null);
  const lastSavedSecRef = useRef(0);

  useBodyScrollLock(Boolean(playingVideo || showManageModal));

  // Sync bottom nav visibility with active player on mobile
  useEffect(() => {
    setIsReaderOpen(Boolean(playingVideo));
    return () => setIsReaderOpen(false);
  }, [playingVideo, setIsReaderOpen]);

  // Filter + Sort videos
  const filteredVideos = useMemo(() => {
    const filtered = videos.filter((v) => {
      const matchesDrive =
        activeDriveFilter === "all" || String(v.driveIndex) === String(activeDriveFilter);
      const matchesQuery =
        !searchQuery.trim() || v.title.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesDrive && matchesQuery;
    });

    if (sortBy === "name") {
      return [...filtered].sort((a, b) => (a.title || "").localeCompare(b.title || ""));
    }
    if (sortBy === "longest") {
      const toSec = (dur) => {
        if (!dur) return 0;
        const parts = dur.split(":").map(Number);
        if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
        if (parts.length === 2) return parts[0] * 60 + parts[1];
        return 0;
      };
      return [...filtered].sort((a, b) => toSec(b.duration) - toSec(a.duration));
    }
    return filtered;
  }, [videos, activeDriveFilter, searchQuery, sortBy]);

  const currentVideoIndex = useMemo(() => {
    if (!playingVideo) return -1;
    return filteredVideos.findIndex((v) => v.id === playingVideo.id);
  }, [playingVideo, filteredVideos]);

  const hasPrev = currentVideoIndex > 0;
  const hasNext = currentVideoIndex >= 0 && currentVideoIndex < filteredVideos.length - 1;

  const openVideo = useCallback((video) => {
    if (!video) return;
    setPlayingVideo(video);
    setPlayerMode(video.stream_url ? "native" : "embed");
    setNativeErrorNote(null);
    setIsPlayerLoading(true);
    setPlaybackSpeed(1);
    lastSavedSecRef.current = 0;
  }, []);

  const goPrevVideo = useCallback(() => {
    if (hasPrev) openVideo(filteredVideos[currentVideoIndex - 1]);
  }, [hasPrev, filteredVideos, currentVideoIndex, openVideo]);

  const goNextVideo = useCallback(() => {
    if (hasNext) openVideo(filteredVideos[currentVideoIndex + 1]);
  }, [hasNext, filteredVideos, currentVideoIndex, openVideo]);

  const seekBy = useCallback((deltaSec) => {
    const el = videoRef.current;
    if (!el) return;
    const nextTime = Math.max(0, Math.min(el.duration || Infinity, (el.currentTime || 0) + deltaSec));
    el.currentTime = nextTime;
  }, []);

  const cycleSpeed = useCallback(() => {
    setPlaybackSpeed((prev) => {
      const idx = SPEED_OPTIONS.indexOf(prev);
      const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
      if (videoRef.current) videoRef.current.playbackRate = next;
      return next;
    });
  }, []);

  const requestFullscreen = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    else if (el.webkitEnterFullscreen) el.webkitEnterFullscreen();
    else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
  }, []);

  // Keyboard shortcuts while player is open
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setPlayingVideo(null);
        setShowManageModal(false);
      } else if (playingVideo && playerMode === "native") {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          seekBy(-10);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          seekBy(10);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [playingVideo, playerMode, seekBy]);

  // Apply playbackRate when video element mounts or speed changes
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed, playingVideo, playerMode]);

  const folderLinksRef = useRef(folderLinks);
  useEffect(() => {
    folderLinksRef.current = folderLinks;
  }, [folderLinks]);

  const fetchVideos = useCallback(async (linksToFetch) => {
    const targets = linksToFetch || folderLinksRef.current;
    if (!targets || targets.length === 0) return;

    setLoading(true);
    setError(null);
    try {
      const res = await axios.get("/api/personal/drive", {
        params: { folderLinks: targets },
      });
      if (res.data.success) {
        setVideos(res.data.data || []);
        setFolderStats(res.data.folderStats || []);
      } else {
        throw new Error(res.data.error || "Gagal memuat video");
      }
    } catch (err) {
      setError(
        err.response?.data?.error || err.message || "Gagal mengambil video dari Google Drive"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Load server-saved config on mount
  useEffect(() => {
    let isMounted = true;
    async function loadServerConfig() {
      try {
        const res = await axios.get("/api/personal/drive/config");
        if (
          isMounted &&
          res.data?.success &&
          Array.isArray(res.data.folderLinks) &&
          res.data.folderLinks.length > 0
        ) {
          const remoteLinks = res.data.folderLinks;
          setFolderLinks(remoteLinks);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(remoteLinks));
          fetchVideos(remoteLinks);
          return;
        }
      } catch (err) {
        console.warn("Gagal mengambil konfigurasi Google Drive dari server:", err.message);
      }

      try {
        const local = localStorage.getItem(STORAGE_KEY);
        if (local) {
          const parsed = JSON.parse(local);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setFolderLinks(parsed);
            fetchVideos(parsed);
            return;
          }
        }
      } catch {
        // ignore invalid local cache
      }

      if (isMounted) setShowManageModal(true);
    }

    loadServerConfig();
    return () => {
      isMounted = false;
    };
  }, [fetchVideos]);

  const handleAddFolder = async () => {
    const cleanLink = inputLink.trim();
    if (!cleanLink) return;

    setIsSaving(true);
    setSaveError(null);

    try {
      const res = await axios.post("/api/personal/drive/config", {
        folderLink: cleanLink,
        action: "add",
      });

      const updatedLinks = res.data?.folderLinks || [...folderLinks, cleanLink];
      setFolderLinks(updatedLinks);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedLinks));
      setInputLink("");
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);

      fetchVideos(updatedLinks);
    } catch (err) {
      setSaveError(
        err.response?.data?.error || err.message || "Gagal menambahkan link folder ke database."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteFolder = async (linkToDelete) => {
    if (
      !window.confirm(
        "Hapus tautan folder Google Drive ini? Video di dalam folder Drive Anda tetap aman."
      )
    ) {
      return;
    }

    try {
      const res = await axios.delete(
        `/api/personal/drive/config?link=${encodeURIComponent(linkToDelete)}`
      );
      const updatedLinks = res.data?.folderLinks || folderLinks.filter((l) => l !== linkToDelete);
      setFolderLinks(updatedLinks);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedLinks));

      if (updatedLinks.length > 0) {
        fetchVideos(updatedLinks);
      } else {
        setVideos([]);
        setFolderStats([]);
        setShowManageModal(true);
      }
    } catch (err) {
      alert("Gagal menghapus folder: " + (err.response?.data?.error || err.message));
    }
  };

  const isApiKeyNotSet = error && error.includes("API_KEY_NOT_SET");

  // Upcoming videos list for quick switching inside player
  const upNextVideos = useMemo(() => {
    if (!playingVideo || filteredVideos.length <= 1) return [];
    const idx = currentVideoIndex >= 0 ? currentVideoIndex : 0;
    const after = filteredVideos.slice(idx + 1, idx + 9);
    const before = filteredVideos.slice(Math.max(0, idx - 3), idx);
    return [...after, ...before];
  }, [playingVideo, filteredVideos, currentVideoIndex]);

  return (
    <div className="min-h-screen text-white pt-6 md:pt-10 px-3.5 sm:px-6 md:px-8 pb-24 relative overflow-hidden bg-surface">
      {/* ── Background Aurora Glow ───────────────────────────────────── */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[55vw] h-[55vw] rounded-full bg-indigo-600/[0.06] blur-[160px]" />
        <div className="absolute top-[30%] right-[-10%] w-[50vw] h-[50vw] rounded-full bg-purple-600/[0.05] blur-[170px]" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto">
        {/* ── Mobile-Optimized Dual-Engine Video Player Modal ──────────── */}
        <AnimatePresence>
          {playingVideo && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              role="dialog"
              aria-modal="true"
              aria-label="Pemutar video pribadi"
              className="fixed inset-0 z-[100] flex items-start md:items-center justify-center sm:p-4 md:p-6 bg-black/95 backdrop-blur-xl overflow-y-auto overscroll-contain"
              onClick={() => setPlayingVideo(null)}
            >
              <motion.div
                initial={{ scale: 0.97, opacity: 0, y: 12 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.97, opacity: 0, y: 12 }}
                transition={{ duration: 0.2 }}
                className="w-full max-w-5xl min-h-screen sm:min-h-0 flex flex-col sm:rounded-3xl overflow-hidden shadow-2xl relative z-10 bg-[#0b0d16] sm:border sm:border-indigo-500/30"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Sticky Video Section on Mobile so controls/playlist stay comfortable below */}
                <div className="sticky top-0 z-30 bg-[#0b0d16] border-b border-white/[0.06]">
                  {/* Player Header */}
                  <div className="flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4 sm:py-3 bg-white/[0.02]">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center shrink-0">
                        <Film size={14} className="text-indigo-400" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display font-bold text-white truncate text-xs sm:text-sm md:text-base">
                          {playingVideo.title}
                        </h3>
                        <div className="flex items-center gap-2 text-[10px] text-gray-400">
                          {playingVideo.driveLabel && (
                            <span className="text-indigo-300 font-mono font-semibold uppercase">
                              {playingVideo.driveLabel}
                            </span>
                          )}
                          {currentVideoIndex >= 0 && (
                            <span>
                              • Video {currentVideoIndex + 1}/{filteredVideos.length}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Player Mode Switch + Close */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      {playingVideo.stream_url && (
                        <div className="flex items-center bg-black/50 p-0.5 rounded-xl border border-white/10 text-[10px] sm:text-xs font-semibold">
                          <button
                            type="button"
                            onClick={() => {
                              setPlayerMode("native");
                              setNativeErrorNote(null);
                              setIsPlayerLoading(true);
                            }}
                            className={`px-2 sm:px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                              playerMode === "native"
                                ? "bg-indigo-600 text-white shadow"
                                : "text-gray-400 hover:text-white"
                            }`}
                            title="Pemutar video langsung (Lebih nyaman di HP)"
                          >
                            <Smartphone size={11} />
                            <span>Cepat</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPlayerMode("embed");
                              setIsPlayerLoading(true);
                            }}
                            className={`px-2 sm:px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                              playerMode === "embed"
                                ? "bg-indigo-600 text-white shadow"
                                : "text-gray-400 hover:text-white"
                            }`}
                            title="Pemutar Google Drive bawaan"
                          >
                            Embed
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => setPlayingVideo(null)}
                        aria-label="Tutup"
                        className="p-2 rounded-xl bg-white/10 hover:bg-rose-600 text-white transition-all active:scale-95 cursor-pointer"
                        title="Tutup (Esc)"
                      >
                        <X size={18} />
                      </button>
                    </div>
                  </div>

                  {/* Video Player Box */}
                  <div className="aspect-video bg-black relative flex items-center justify-center overflow-hidden">
                    {isPlayerLoading && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-neutral-950 text-gray-400 z-0">
                        <Loader2 size={32} className="animate-spin text-indigo-400" />
                        <span className="text-xs text-gray-400 font-medium animate-pulse">
                          {playerMode === "native"
                            ? "Menghubungkan stream video..."
                            : "Memuat player Google Drive..."}
                        </span>
                      </div>
                    )}

                    {playerMode === "native" && playingVideo.stream_url ? (
                      <video
                        key={`native-${playingVideo.id}`}
                        ref={videoRef}
                        src={playingVideo.stream_url}
                        poster={playingVideo.thumbnail || undefined}
                        controls
                        autoPlay
                        playsInline
                        preload="metadata"
                        onLoadedMetadata={(e) => {
                          setIsPlayerLoading(false);
                          const vid = e.currentTarget;
                          vid.playbackRate = playbackSpeed;
                          const saved = progressMap[playingVideo.id];
                          if (
                            saved &&
                            saved.time > 5 &&
                            vid.duration &&
                            saved.time < vid.duration * 0.95
                          ) {
                            vid.currentTime = saved.time;
                          }
                        }}
                        onCanPlay={() => setIsPlayerLoading(false)}
                        onTimeUpdate={(e) => {
                          const vid = e.currentTarget;
                          const sec = Math.floor(vid.currentTime || 0);
                          if (Math.abs(sec - lastSavedSecRef.current) >= 4) {
                            lastSavedSecRef.current = sec;
                            saveVideoProgress(playingVideo.id, vid.currentTime, vid.duration);
                            setProgressMap(loadAllProgress());
                          }
                        }}
                        onEnded={() => {
                          saveVideoProgress(playingVideo.id, 0, 100);
                          if (hasNext) goNextVideo();
                        }}
                        onError={() => {
                          setNativeErrorNote(
                            "Format video ini beralih otomatis ke mode Embed Google Drive."
                          );
                          setPlayerMode("embed");
                          setIsPlayerLoading(true);
                        }}
                        className="w-full h-full object-contain bg-black relative z-10"
                      />
                    ) : (
                      <iframe
                        key={`embed-${playingVideo.id}`}
                        src={`https://drive.google.com/file/d/${playingVideo.id}/preview`}
                        title={playingVideo.title}
                        className="w-full h-full border-0 relative z-10"
                        allow="autoplay; fullscreen"
                        allowFullScreen
                        onLoad={() => setIsPlayerLoading(false)}
                      />
                    )}
                  </div>

                  {/* Mobile-Friendly Quick Controls Bar */}
                  <div className="px-3 py-2 sm:px-4 sm:py-2.5 bg-[#0e101c] border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        onClick={goPrevVideo}
                        disabled={!hasPrev}
                        className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 active:scale-95 disabled:opacity-30 text-xs font-semibold text-gray-200 flex items-center gap-1 cursor-pointer transition-all"
                        title="Video Sebelumnya"
                      >
                        <SkipBack size={14} />
                        <span className="hidden xs:inline">Prev</span>
                      </button>

                      {playerMode === "native" && (
                        <>
                          <button
                            type="button"
                            onClick={() => seekBy(-10)}
                            className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-indigo-500/20 active:scale-95 text-xs font-bold text-gray-200 hover:text-indigo-300 flex items-center gap-1 cursor-pointer transition-all"
                            title="Mundur 10 detik"
                          >
                            <RotateCcw size={13} />
                            <span>10s</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => seekBy(10)}
                            className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-indigo-500/20 active:scale-95 text-xs font-bold text-gray-200 hover:text-indigo-300 flex items-center gap-1 cursor-pointer transition-all"
                            title="Maju 10 detik"
                          >
                            <span>10s</span>
                            <RotateCw size={13} />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={goNextVideo}
                        disabled={!hasNext}
                        className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 active:scale-95 disabled:opacity-30 text-xs font-semibold text-gray-200 flex items-center gap-1 cursor-pointer transition-all"
                        title="Video Berikutnya"
                      >
                        <span className="hidden xs:inline">Next</span>
                        <SkipForward size={14} />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2">
                      {playerMode === "native" && (
                        <>
                          <button
                            type="button"
                            onClick={cycleSpeed}
                            className="px-2.5 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-xs font-mono font-bold text-indigo-300 flex items-center gap-1 cursor-pointer active:scale-95 transition-all"
                            title="Kecepatan Putar"
                          >
                            <Gauge size={13} />
                            <span>{playbackSpeed}x</span>
                          </button>

                          <button
                            type="button"
                            onClick={requestFullscreen}
                            className="p-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-gray-200 hover:text-white cursor-pointer active:scale-95 transition-all"
                            title="Layar Penuh"
                          >
                            <Maximize size={15} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Note if auto-fallback happened */}
                {nativeErrorNote && (
                  <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/20 text-[11px] text-amber-300">
                    {nativeErrorNote}
                  </div>
                )}

                {/* Metadata & Actions */}
                <div className="p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-400 border-b border-white/5 bg-neutral-900/70">
                  <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                    {playingVideo.duration && (
                      <span className="flex items-center gap-1.5 text-gray-300 font-medium">
                        <Clock size={13} className="text-indigo-400" /> {playingVideo.duration}
                      </span>
                    )}
                    {playingVideo.size && (
                      <span className="flex items-center gap-1.5 text-gray-300 font-medium">
                        <HardDrive size={13} className="text-indigo-400" /> {playingVideo.size}
                      </span>
                    )}
                    {progressMap[playingVideo.id]?.time > 5 && (
                      <span className="text-[11px] text-cyan-400 font-mono">
                        Terakhir: {formatSeconds(progressMap[playingVideo.id].time)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <a
                      href={`https://drive.google.com/file/d/${playingVideo.id}/view`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 hover:text-indigo-200 border border-indigo-500/30 font-medium transition-all active:scale-95"
                    >
                      <ExternalLink size={13} />
                      <span>Buka di Drive</span>
                    </a>
                    {playingVideo.download_url && (
                      <a
                        href={playingVideo.download_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white border border-white/10 font-medium transition-all active:scale-95"
                      >
                        <Download size={13} />
                        <span>Download</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* Up Next Playlist inside Modal */}
                {upNextVideos.length > 0 && (
                  <div className="p-3 sm:p-4 bg-[#07080f] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
                        <ListVideo size={14} className="text-indigo-400" />
                        Putar Berikutnya
                      </span>
                      <span className="text-[11px] text-gray-500">
                        Tap untuk langsung ganti video
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-64 sm:max-h-48 overflow-y-auto pr-1">
                      {upNextVideos.map((v) => (
                        <button
                          key={`upnext-${v.id}`}
                          type="button"
                          onClick={() => openVideo(v)}
                          className="flex items-center gap-2.5 p-2 rounded-xl bg-white/[0.03] hover:bg-indigo-500/15 border border-white/[0.06] hover:border-indigo-500/30 text-left transition-all cursor-pointer group active:scale-98"
                        >
                          <div className="w-20 aspect-video rounded-lg bg-black overflow-hidden relative shrink-0 flex items-center justify-center">
                            {v.thumbnail ? (
                              <img
                                src={v.thumbnail}
                                alt={v.title}
                                loading="lazy"
                                className="w-full h-full object-cover opacity-80 group-hover:opacity-100"
                              />
                            ) : (
                              <Film size={16} className="text-gray-600" />
                            )}
                            {v.duration && (
                              <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/80 text-[9px] font-mono text-white">
                                {v.duration}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-gray-200 group-hover:text-indigo-300 line-clamp-2 leading-tight">
                              {v.title}
                            </p>
                            <div className="flex items-center gap-2 text-[10px] text-gray-500 mt-1">
                              {v.driveLabel && <span>{v.driveLabel}</span>}
                              {v.size && <span>• {v.size}</span>}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Manage Drive Folders Modal */}
        <AnimatePresence>
          {showManageModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              role="dialog"
              aria-modal="true"
              aria-label="Kelola folder Google Drive"
              className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md overscroll-contain"
              onClick={() => setShowManageModal(false)}
            >
              <motion.div
                initial={{ scale: 0.95, opacity: 0, y: 15 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.95, opacity: 0, y: 15 }}
                className="w-full max-w-xl max-h-[90vh] overflow-y-auto overscroll-contain bg-neutral-900 border border-white/10 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
                      <FolderPlus size={18} />
                    </div>
                    <div>
                      <h3 className="font-bold text-white text-base">
                        Kelola Folder Google Drive
                      </h3>
                      <p className="text-xs text-gray-400">
                        Hubungkan beberapa akun Drive (15 GB + 15 GB gratis)
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowManageModal(false)}
                    aria-label="Tutup"
                    className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-white/10 cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Form Input Tambah Folder Baru */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-gray-300 flex items-center justify-between">
                    <span>Tambah Link Folder Baru:</span>
                    <span className="text-[10px] text-indigo-400">
                      Pastikan sharing: "Anyone with link"
                    </span>
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={inputLink}
                      onChange={(e) => setInputLink(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && !isSaving && handleAddFolder()}
                      placeholder="https://drive.google.com/drive/folders/..."
                      disabled={isSaving}
                      className="flex-1 bg-black/50 border border-white/10 focus:border-indigo-500 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none transition-colors"
                    />
                    <button
                      onClick={handleAddFolder}
                      disabled={!inputLink.trim() || isSaving}
                      className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all shrink-0"
                    >
                      {isSaving ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Plus size={14} />
                      )}
                      <span>Tambah Drive</span>
                    </button>
                  </div>
                </div>

                {saveError && (
                  <div className="bg-red-500/15 border border-red-500/30 text-red-300 px-3 py-2 rounded-xl text-xs flex items-center gap-2">
                    <AlertCircle size={14} className="shrink-0 text-red-400" />
                    <span>{saveError}</span>
                  </div>
                )}

                {saveSuccess && (
                  <div className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 px-3 py-2 rounded-xl text-xs flex items-center gap-2">
                    <Check size={14} className="shrink-0 text-emerald-400" />
                    <span>Folder berhasil ditambahkan dan disimpan permanen!</span>
                  </div>
                )}

                {/* Daftar Folder yang Sedang Terhubung */}
                <div className="space-y-2 pt-2">
                  <span className="text-xs font-semibold text-gray-400 block uppercase tracking-wider">
                    Folder Terhubung ({folderLinks.length}):
                  </span>

                  {folderLinks.length === 0 ? (
                    <p className="text-xs text-gray-500 italic py-2 text-center">
                      Belum ada folder Google Drive yang terhubung.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {folderLinks.map((link, idx) => {
                        const stat = folderStats.find((s) => s.driveIndex === idx + 1);
                        return (
                          <div
                            key={`folder-row-${idx}`}
                            className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/10 hover:border-white/20 transition-all text-xs"
                          >
                            <div className="min-w-0 pr-3">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-white px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[10px]">
                                  Drive {idx + 1}
                                </span>
                                {stat && stat.status === "ok" && (
                                  <span className="text-[10px] text-emerald-400 font-medium">
                                    {stat.count} Video
                                  </span>
                                )}
                                {stat && stat.status === "error" && (
                                  <span
                                    className="text-[10px] text-red-400 font-medium"
                                    title={stat.error}
                                  >
                                    ⚠️ Error izin/akses
                                  </span>
                                )}
                              </div>
                              <p className="text-gray-400 font-mono text-[11px] truncate mt-1">
                                {link}
                              </p>
                            </div>
                            <button
                              onClick={() => handleDeleteFolder(link)}
                              className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all shrink-0"
                              title="Hapus folder ini"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-white/5 flex items-center justify-between text-xs text-gray-400">
                  <span>💡 Total Kapasitas: {folderLinks.length * 15} GB</span>
                  <button
                    onClick={() => setShowManageModal(false)}
                    className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-medium transition-all"
                  >
                    Selesai
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Change PIN Modal */}
        <ChangePinModal
          isOpen={showChangePin}
          onClose={() => setShowChangePin(false)}
          onSuccess={(msg) => {
            setPinToast(msg);
            setTimeout(() => setPinToast(null), 3500);
          }}
        />

        {pinToast && (
          <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[120] px-4 py-2.5 rounded-2xl bg-emerald-950/90 text-emerald-200 border border-emerald-500/30 text-xs font-semibold shadow-2xl">
            {pinToast}
          </div>
        )}

        {/* Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/30 shrink-0">
              <Film size={20} className="text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-extrabold tracking-tight text-white">
                  Video Pribadi
                </h1>
                {folderLinks.length > 0 && (
                  <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <Database size={11} /> {folderLinks.length} Drive Aktif (
                    {folderLinks.length * 15} GB)
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-400 flex items-center gap-2 mt-0.5">
                <span>Pemutar langsung mobile-friendly + Resume otomatis</span>
                {folderLinks.length > 0 && (
                  <span className="sm:hidden inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <Database size={9} /> {folderLinks.length} Drive
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
            <button
              type="button"
              onClick={() => setShowChangePin(true)}
              className="px-3 py-2 text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-gray-300 hover:text-white transition-all flex items-center gap-1.5 cursor-pointer"
              title="Ubah PIN Vault"
            >
              <KeyRound size={13} className="text-amber-400" />
              <span className="hidden sm:inline">Ubah PIN</span>
            </button>
            <button
              type="button"
              onClick={lockVault}
              className="px-3 py-2 text-xs bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 rounded-xl text-rose-300 hover:text-white transition-all flex items-center gap-1.5 cursor-pointer"
              title="Kunci Vault Sekarang"
            >
              <Lock size={13} />
              <span>Kunci</span>
            </button>
            <button
              type="button"
              onClick={activateCamouflage}
              className="px-3 py-2 text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-gray-300 hover:text-white transition-all flex items-center gap-1.5 cursor-pointer"
              title="Mode Kamuflase (Esc 2x)"
            >
              <EyeOff size={13} />
              <span className="hidden sm:inline">Kamuflase</span>
            </button>
            <button
              onClick={() => fetchVideos()}
              disabled={loading || folderLinks.length === 0}
              className="px-3.5 py-2 text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-gray-300 hover:text-white transition-all flex items-center gap-1.5 active:scale-95 disabled:opacity-50"
              title="Muat ulang daftar video"
            >
              <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
              <span>Refresh</span>
            </button>
            <button
              onClick={() => setShowManageModal(true)}
              className="px-3.5 py-2 text-xs bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/30 rounded-xl text-indigo-300 hover:text-white transition-all flex items-center gap-1.5 active:scale-95 font-semibold"
            >
              <FolderPlus size={13} />
              <span>
                {folderLinks.length > 0
                  ? `Kelola Drive (${folderLinks.length})`
                  : "+ Hubungkan Drive"}
              </span>
            </button>
          </div>
        </div>

        {/* Filter Toolbar: Tab Drive, Sort & Search */}
        {folderLinks.length > 0 && (
          <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-surface-50 p-3 rounded-2xl border border-white/[0.07] shadow-soft">
            {/* Drive Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 md:pb-0">
              <button
                onClick={() => setActiveDriveFilter("all")}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  activeDriveFilter === "all"
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                    : "bg-white/5 text-gray-400 hover:text-white hover:bg-white/10"
                }`}
              >
                Semua ({videos.length})
              </button>
              {folderLinks.map((_, idx) => {
                const driveIdx = idx + 1;
                const count = videos.filter((v) => v.driveIndex === driveIdx).length;
                return (
                  <button
                    key={`filter-drive-${driveIdx}`}
                    onClick={() => setActiveDriveFilter(String(driveIdx))}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                      activeDriveFilter === String(driveIdx)
                        ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                        : "bg-white/5 text-gray-400 hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <HardDrive size={11} />
                    <span>Drive {driveIdx}</span>
                    <span className="text-[10px] opacity-75">({count})</span>
                  </button>
                );
              })}
              <button
                onClick={() => setShowManageModal(true)}
                className="px-2.5 py-1.5 rounded-xl text-xs font-medium text-indigo-400 hover:text-indigo-300 hover:bg-indigo-500/10 transition-all flex items-center gap-1 whitespace-nowrap"
                title="Tambah Google Drive baru"
              >
                <Plus size={13} />
                <span>Drive Baru</span>
              </button>
            </div>

            {/* Sort & Quick Search Input */}
            <div className="flex items-center gap-2 w-full md:w-auto">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-gray-300 focus:outline-none focus:border-indigo-500"
              >
                <option value="newest">Terbaru</option>
                <option value="longest">Terpanjang</option>
                <option value="name">Nama A–Z</option>
              </select>

              <div className="relative flex-1 md:w-56">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari video..."
                  className="w-full bg-black/40 border border-white/10 rounded-xl pl-8 pr-7 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500 transition-colors"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Loading state */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-32 gap-4">
            <Loader2 size={40} className="animate-spin text-indigo-400" />
            <p className="text-sm text-gray-400 animate-pulse">
              Mengambil video dari {folderLinks.length} folder Google Drive...
            </p>
          </div>
        )}

        {/* Error state */}
        {!loading && error && !isApiKeyNotSet && (
          <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
            <AlertCircle size={40} className="text-red-400/60" />
            <p className="text-red-400 text-sm max-w-md">{error}</p>
            <div className="flex items-center gap-3">
              <button
                onClick={() => fetchVideos()}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-sm transition-colors border border-white/10"
              >
                Coba Lagi
              </button>
              <button
                onClick={() => setShowManageModal(true)}
                className="px-4 py-2 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 rounded-xl text-sm transition-colors border border-indigo-500/30"
              >
                Kelola Folder Drive
              </button>
            </div>
          </div>
        )}

        {/* Empty State / Belum ada folder */}
        {!loading && !error && folderLinks.length === 0 && (
          <div className="flex flex-col items-center justify-center py-24 gap-4 text-center bg-neutral-900/40 rounded-3xl border border-white/5 p-8 max-w-lg mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
              <FolderPlus size={32} />
            </div>
            <div>
              <h3 className="text-white font-bold text-lg mb-1">
                Belum Ada Google Drive Terhubung
              </h3>
              <p className="text-gray-400 text-xs leading-relaxed max-w-md">
                Hubungkan folder Google Drive publik Anda untuk mulai menonton video. Anda bisa
                menghubungkan lebih dari 1 akun Drive jika kapasitas akun pertama sudah penuh.
              </p>
            </div>
            <button
              onClick={() => setShowManageModal(true)}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2"
            >
              <Plus size={14} /> Hubungkan Folder Drive Sekarang
            </button>
          </div>
        )}

        {/* Folder Kosong */}
        {!loading && !error && folderLinks.length > 0 && videos.length === 0 && (
          <div className="flex flex-col items-center justify-center py-32 gap-4 text-center">
            <Film size={48} className="text-gray-700" />
            <h3 className="text-gray-300 font-bold text-lg">Folder Kosong</h3>
            <p className="text-gray-500 text-sm max-w-sm">
              Tidak ada file video ditemukan di folder yang terhubung. Pastikan folder berisi file
              video (.mp4, .mov, .mkv, .webm) dan link diset ke "Anyone with the link can view".
            </p>
            <button
              onClick={() => setShowManageModal(true)}
              className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-xs text-gray-300 border border-white/10"
            >
              Kelola Folder
            </button>
          </div>
        )}

        {/* Video Grid (2 cols cleanly on mobile, up to 5 cols on desktop) */}
        {!loading && !error && filteredVideos.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                Menampilkan {filteredVideos.length} Video{" "}
                {activeDriveFilter !== "all" ? `(Drive ${activeDriveFilter})` : `(Total)`}
              </span>
            </div>

            <div className="video-grid">
              {filteredVideos.map((video, i) => {
                const prog = progressMap[video.id];
                const pct =
                  prog && prog.duration > 0
                    ? Math.min(100, Math.round((prog.time / prog.duration) * 100))
                    : 0;

                return (
                  <motion.div
                    key={video.id}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(i * 0.02, 0.25) }}
                    className="media-card group overflow-hidden cursor-pointer flex flex-col active:scale-[0.98]"
                    onClick={() => openVideo(video)}
                  >
                    <div className="aspect-video relative overflow-hidden bg-surface-200 flex items-center justify-center">
                      {video.thumbnail ? (
                        <img
                          src={video.thumbnail}
                          alt={video.title}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover transition-transform duration-500 md:group-hover:scale-105"
                        />
                      ) : (
                        <Film size={28} className="text-gray-500" />
                      )}

                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[rgb(0_0_0/0.72)] to-transparent" />

                      {/* Drive Badge */}
                      {folderLinks.length > 1 && video.driveLabel && (
                        <div className="absolute top-2.5 left-2.5 z-10">
                          <span className="px-2 py-0.5 rounded-lg bg-[rgb(0_0_0/0.65)] backdrop-blur-md text-[#fff] font-bold text-[10px] border border-[rgb(255_255_255/0.14)]">
                            {video.driveLabel}
                          </span>
                        </div>
                      )}

                      {/* Duration Pill */}
                      {video.duration && (
                        <div className="absolute bottom-2.5 right-2.5 z-10 px-2 py-0.5 rounded-md bg-[rgb(0_0_0/0.75)] text-[10.5px] font-mono font-semibold text-[#fff]">
                          {video.duration}
                        </div>
                      )}

                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-[rgb(0_0_0/0.18)]">
                        <div className="w-11 h-11 rounded-full bg-[rgb(255_255_255/0.94)] text-[#111] flex items-center justify-center shadow-xl transform scale-90 group-hover:scale-100 transition-transform">
                          <Play size={18} className="fill-current ml-0.5" />
                        </div>
                      </div>

                      {/* Saved Watch Progress Bar */}
                      {pct > 2 && (
                        <div className="absolute bottom-0 inset-x-0 h-1 bg-[rgb(255_255_255/0.2)] z-20">
                          <div
                            className="h-full bg-gradient-to-r from-violet-400 to-indigo-400"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      )}
                    </div>

                    <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between bg-surface-50">
                      <h3 className="text-[13px] sm:text-[13.5px] font-semibold text-gray-100 line-clamp-2 leading-snug group-hover:text-accent-soft transition-colors">
                        {video.title}
                      </h3>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-gray-500 pt-2 mt-2 border-t border-white/[0.05]">
                        <span className="flex items-center gap-1">
                          <HardDrive size={11} /> {video.size || "Google Drive"}
                        </span>
                        {pct > 2 && pct < 95 && (
                          <span className="text-accent-soft font-mono font-semibold">{pct}% ditonton</span>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}

        {/* No Search Results */}
        {!loading && !error && videos.length > 0 && filteredVideos.length === 0 && (
          <div className="py-20 text-center text-gray-400 text-sm">
            Tidak ada video yang cocok dengan pencarian "{searchQuery}".
          </div>
        )}
      </div>
    </div>
  );
}

export default function PersonalVideoPage(props) {
  return (
    <VaultPinGate title="Video Pribadi">
      <PersonalVideoVault {...props} />
    </VaultPinGate>
  );
}
