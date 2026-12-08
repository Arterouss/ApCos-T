import React, { useState, useEffect, useRef, useCallback } from "react";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import {
  Loader2,
  Camera,
  AlertCircle,
  X,
  ZoomIn,
  Trash2,
  RefreshCw,
  Send,
  Download,
  CheckCircle2,
  Lock,
  KeyRound,
  EyeOff,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { downloadMedia, getSafeFilename } from "../utils/downloadHelper";
import { useVault } from "../context/VaultContext";
import VaultPinGate, { ChangePinModal } from "../components/VaultPinGate";
import { usePersistentState, useScrollRestoration } from "../hooks/usePersistentState";

const HIDDEN_KEY = "apicos_hidden_photos";

function PersonalPhotoVault() {
  const { lockVault, activateCamouflage } = useVault();
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedIndex, setSelectedIndex] = useState(null);
  const [activeTab, setActiveTab] = usePersistentState("personal_photo_tab", "Semua");
  useScrollRestoration("personal_photo", !loading);
  const [downloadingId, setDownloadingId] = useState(null);
  const [toast, setToast] = useState(null);
  const [showChangePin, setShowChangePin] = useState(false);

  const toastTimeoutRef = useRef(null);
  const touchStartX = useRef(null);
  const touchStartY = useRef(null);

  const [hiddenIds, setHiddenIds] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(HIDDEN_KEY) || "[]"));
    } catch {
      return new Set();
    }
  });

  const showToast = (type, message) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToast({ type, message });
    toastTimeoutRef.current = setTimeout(() => {
      setToast(null);
    }, 3800);
  };

  const filteredPhotos = photos
    .filter((photo) => !hiddenIds.has(photo.id))
    .filter((photo) => {
      if (activeTab === "Semua") return true;
      const caption = (photo.caption || "").toLowerCase();
      return caption.includes(`#${activeTab.toLowerCase()}`);
    });

  const selectedPhoto =
    selectedIndex !== null && filteredPhotos[selectedIndex]
      ? filteredPhotos[selectedIndex]
      : null;

  const hasPrev = selectedIndex !== null && selectedIndex > 0;
  const hasNext = selectedIndex !== null && selectedIndex < filteredPhotos.length - 1;

  const goPrev = useCallback(() => {
    setSelectedIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : prev));
  }, []);

  const goNext = useCallback(() => {
    setSelectedIndex((prev) =>
      prev !== null && prev < filteredPhotos.length - 1 ? prev + 1 : prev
    );
  }, [filteredPhotos.length]);

  // Keyboard navigation in lightbox
  useEffect(() => {
    if (selectedIndex === null) return;
    const onKeyDown = (e) => {
      if (e.key === "ArrowLeft") goPrev();
      else if (e.key === "ArrowRight") goNext();
      else if (e.key === "Escape") {
        e.stopPropagation();
        setSelectedIndex(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedIndex, goPrev, goNext]);

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    touchStartX.current = null;
    touchStartY.current = null;

    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      if (dx > 0) goPrev();
      else goNext();
    }
  };

  const handleDownload = async (photo, e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!photo || !photo.url) return;

    const id = photo.id;
    setDownloadingId(id);

    const title = photo.caption
      ? photo.caption.replace(/#/g, "").trim().slice(0, 30)
      : `Foto_Pribadi_${photo.message_id || photo.id || Date.now()}`;
    const filename = getSafeFilename(title, photo.url, "photo");

    showToast("info", `Mengunduh ${filename}...`);

    try {
      let downloadUrl = photo.url;
      if (
        downloadUrl.startsWith("/api/telegram/image") &&
        !downloadUrl.includes("download=1")
      ) {
        downloadUrl += `&download=1&filename=${encodeURIComponent(filename)}`;
      }

      await downloadMedia(downloadUrl, filename);
      showToast("success", `Foto "${filename}" berhasil diunduh!`);
    } catch (err) {
      console.error("Gagal download foto:", err);
      showToast("error", `Gagal mengunduh: ${err.message || "Kesalahan jaringan"}`);
    } finally {
      setDownloadingId(null);
    }
  };

  const deletePhoto = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm("Apakah Anda yakin ingin menghapus foto ini selamanya?")) return;

    setHiddenIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });

    try {
      await axios.delete(`/api/personal/photos?id=${encodeURIComponent(id)}`);
      setPhotos((prev) => prev.filter((p) => p.id !== id));
      if (selectedPhoto && selectedPhoto.id === id) {
        setSelectedIndex(null);
      }
      showToast("success", "Foto berhasil dihapus.");
    } catch (err) {
      console.error("Gagal menghapus foto:", err);
      setHiddenIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      showToast("error", "Gagal menghapus foto.");
    }
  };

  const categories = ["Semua", "MyGoon", "Cosplay", "Gravure"];

  const fetchPhotos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get("/api/personal/photos");
      if (res.data.success) {
        setPhotos(res.data.data);
      } else {
        throw new Error(res.data.error || "Gagal memuat foto");
      }
    } catch (err) {
      setError(err.response?.data?.error || err.message || "Gagal terhubung ke server");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPhotos();
  }, [fetchPhotos]);

  const isTokenNotSet = error && (error.includes("TOKEN_NOT_SET") || error.includes("Token"));

  return (
    <div className="min-h-screen text-white pt-6 md:pt-10 px-4 sm:px-6 md:px-8 pb-24 relative overflow-hidden bg-surface">
      {/* ── Background Aurora Glow ───────────────────────────────────── */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[55vw] h-[55vw] rounded-full bg-blue-600/[0.06] blur-[160px]" />
        <div className="absolute top-[30%] right-[-10%] w-[50vw] h-[50vw] rounded-full bg-cyan-600/[0.05] blur-[170px]" />
      </div>

      {/* ── Toast Notification ────────────────────────────────────────── */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -24, scale: 0.95 }}
            className={`fixed top-5 left-1/2 -translate-x-1/2 z-[120] flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-2xl text-xs sm:text-sm font-medium backdrop-blur-xl border ${
              toast.type === "success"
                ? "bg-emerald-950/90 text-emerald-200 border-emerald-500/30 shadow-emerald-900/30"
                : toast.type === "error"
                ? "bg-rose-950/90 text-rose-200 border-rose-500/30 shadow-rose-900/30"
                : "bg-neutral-900/90 text-cyan-200 border-cyan-500/30 shadow-cyan-900/30"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
            ) : toast.type === "error" ? (
              <AlertCircle size={16} className="text-rose-400 shrink-0" />
            ) : (
              <Loader2 size={16} className="animate-spin text-cyan-400 shrink-0" />
            )}
            <span className="max-w-xs sm:max-w-md truncate">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-1 text-gray-400 hover:text-white p-0.5 rounded cursor-pointer"
            >
              <X size={14} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lightbox Modal (Swipeable + Keyboard Navigation) */}
      <AnimatePresence>
        {selectedPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-xl flex flex-col items-center justify-center p-4"
            onClick={() => setSelectedIndex(null)}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {/* Top Toolbar */}
            <div
              className="absolute top-4 inset-x-4 flex items-center justify-between z-20"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-3 py-1.5 rounded-full bg-white/10 text-xs font-mono font-semibold text-gray-200 border border-white/10">
                {selectedIndex + 1} / {filteredPhotos.length}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-cyan-300 hover:text-white transition-all flex items-center gap-1.5 cursor-pointer text-xs font-semibold backdrop-blur-md border border-white/10"
                  onClick={(e) => handleDownload(selectedPhoto, e)}
                  disabled={downloadingId === selectedPhoto.id}
                  title="Unduh Foto Ini"
                >
                  {downloadingId === selectedPhoto.id ? (
                    <Loader2 size={16} className="animate-spin text-cyan-400" />
                  ) : (
                    <Download size={16} className="text-cyan-400" />
                  )}
                  <span className="hidden sm:inline">Unduh Foto</span>
                </button>

                <button
                  type="button"
                  className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                  onClick={() => setSelectedIndex(null)}
                  title="Tutup"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Prev Button */}
            {hasPrev && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goPrev();
                }}
                className="absolute left-2 sm:left-6 z-20 p-2.5 sm:p-3.5 rounded-full bg-black/60 hover:bg-cyan-500/80 text-white hover:text-black border border-white/15 transition-all cursor-pointer active:scale-95"
                aria-label="Foto sebelumnya"
              >
                <ChevronLeft size={22} />
              </button>
            )}

            {/* Main Image */}
            <AnimatePresence mode="wait">
              <motion.img
                key={selectedPhoto.id}
                initial={{ scale: 0.94, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.94, opacity: 0 }}
                transition={{ duration: 0.16 }}
                src={selectedPhoto.url}
                alt={selectedPhoto.caption || "Foto Pribadi"}
                draggable={false}
                className="max-h-[82vh] max-w-full object-contain rounded-2xl shadow-2xl select-none"
                onClick={(e) => e.stopPropagation()}
              />
            </AnimatePresence>

            {/* Next Button */}
            {hasNext && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goNext();
                }}
                className="absolute right-2 sm:right-6 z-20 p-2.5 sm:p-3.5 rounded-full bg-black/60 hover:bg-cyan-500/80 text-white hover:text-black border border-white/15 transition-all cursor-pointer active:scale-95"
                aria-label="Foto berikutnya"
              >
                <ChevronRight size={22} />
              </button>
            )}

            {/* Bottom Caption & Swipe Hint */}
            <div className="absolute bottom-5 left-0 right-0 text-center px-4 pointer-events-none space-y-1">
              {selectedPhoto.caption && (
                <p className="text-xs sm:text-sm text-gray-200 drop-shadow">
                  {selectedPhoto.caption}
                </p>
              )}
              {filteredPhotos.length > 1 && (
                <p className="text-[11px] text-gray-500">
                  Geser layar ↔ atau gunakan tombol panah untuk berpindah foto
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ChangePinModal
        isOpen={showChangePin}
        onClose={() => setShowChangePin(false)}
        onSuccess={(msg) => showToast("success", msg)}
      />

      <div className="relative z-10 max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8 flex flex-col lg:flex-row justify-between items-start lg:items-end gap-4 border-b border-white/[0.06] pb-8">
          <div>
            <div
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider mb-3"
              style={{
                background: "rgba(0, 229, 255, 0.1)",
                color: "#00e5ff",
                border: "1px solid rgba(0, 229, 255, 0.3)",
              }}
            >
              <Camera size={12} />
              <span>Telegram Photo Vault</span>
            </div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-display font-black tracking-tight mb-2">
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-blue-400 via-cyan-400 to-sky-400">
                Foto Pribadi
              </span>
            </h1>
            <p className="text-gray-400 text-xs sm:text-sm max-w-lg leading-relaxed">
              Koleksi foto pribadi yang Anda kirimkan ke Bot Telegram ApiCos. Terlindungi oleh PIN Vault.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-stretch lg:self-auto justify-start lg:justify-end">
            <a
              href="https://t.me/inimyvideo_bot"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 rounded-xl text-xs font-semibold text-cyan-300 hover:text-white transition-all flex items-center gap-1.5 cursor-pointer"
              style={{
                background: "rgba(0, 229, 255, 0.08)",
                border: "1px solid rgba(0, 229, 255, 0.25)",
              }}
              title="Buka Chat Bot Telegram"
            >
              <Send size={13} />
              <span>@inimyvideo_bot</span>
            </a>

            <button
              type="button"
              onClick={() => setShowChangePin(true)}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-gray-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition-all flex items-center gap-1.5 cursor-pointer"
              title="Atur atau Ubah PIN Vault"
            >
              <KeyRound size={13} className="text-amber-400" />
              <span className="hidden sm:inline">Ubah PIN</span>
            </button>

            <button
              type="button"
              onClick={lockVault}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-300 hover:text-white bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 transition-all flex items-center gap-1.5 cursor-pointer"
              title="Kunci Vault Sekarang"
            >
              <Lock size={13} />
              <span>Kunci</span>
            </button>

            <button
              type="button"
              onClick={activateCamouflage}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-gray-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition-all flex items-center gap-1.5 cursor-pointer"
              title="Mode Kamuflase (Esc 2x)"
            >
              <EyeOff size={13} className="text-gray-400" />
              <span className="hidden sm:inline">Kamuflase</span>
            </button>

            {!loading && !error && (
              <button
                onClick={fetchPhotos}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-gray-300 hover:text-white transition-all flex items-center gap-1.5 cursor-pointer"
                style={{
                  background: "rgba(255, 255, 255, 0.04)",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                }}
              >
                <RefreshCw size={13} />
                <span>Refresh</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter Tabs */}
        {!loading && !error && photos.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-8">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  setActiveTab(cat);
                  setSelectedIndex(null);
                }}
                className={`px-4 py-1.5 rounded-xl text-xs font-semibold transition-all duration-300 cursor-pointer ${
                  activeTab === cat ? "text-black shadow-lg" : "text-gray-400 hover:text-white"
                }`}
                style={{
                  background:
                    activeTab === cat
                      ? "linear-gradient(135deg, #00e5ff, #0070f3)"
                      : "rgba(255, 255, 255, 0.03)",
                  border:
                    activeTab === cat
                      ? "1px solid rgba(0, 229, 255, 0.8)"
                      : "1px solid rgba(255, 255, 255, 0.06)",
                  boxShadow: activeTab === cat ? "0 0 15px rgba(0, 229, 255, 0.35)" : "none",
                }}
              >
                {cat === "Semua" ? "Semua" : `#${cat}`}
              </button>
            ))}
          </div>
        )}

        {/* Setup Guide jika token belum diset */}
        {isTokenNotSet && (
          <div
            className="rounded-3xl p-8 max-w-xl mx-auto my-12 text-center"
            style={{
              background: "rgb(var(--bg-1) / 0.85)",
              backdropFilter: "blur(16px)",
              border: "1px solid rgba(0, 229, 255, 0.25)",
              boxShadow: "0 20px 60px rgba(0, 0, 0, 0.6)",
            }}
          >
            <Camera size={44} className="mx-auto mb-4 text-neon-cyan" />
            <h3 className="font-display font-black text-white text-xl mb-2">
              Setup Bot Telegram Diperlukan
            </h3>
            <p className="text-xs sm:text-sm text-gray-400 leading-relaxed mb-6">
              Tambahkan{" "}
              <code className="bg-white/10 px-2 py-0.5 rounded text-xs text-neon-cyan font-mono">
                TELEGRAM_BOT_TOKEN
              </code>{" "}
              ke Environment Variables Anda, lalu restart server.
            </p>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="py-32 flex flex-col items-center justify-center gap-3">
            <Loader2 size={36} className="text-cyan-400 animate-spin" />
            <p className="text-xs text-gray-400 font-mono tracking-wider">
              MEMUAT FOTO VAULT...
            </p>
          </div>
        )}

        {/* Error State */}
        {!loading && error && !isTokenNotSet && (
          <div className="py-20 text-center glass-card rounded-3xl p-8 max-w-md mx-auto border border-rose-500/20">
            <AlertCircle size={36} className="text-rose-400 mx-auto mb-3" />
            <h3 className="text-white font-bold text-base mb-1">Gagal Mengambil Foto</h3>
            <p className="text-gray-400 text-xs mb-4">{error}</p>
            <button
              onClick={fetchPhotos}
              className="px-5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold transition-all cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* Kosong */}
        {!loading && !error && filteredPhotos.length === 0 && (
          <div
            className="py-24 text-center rounded-3xl p-8 max-w-md mx-auto flex flex-col items-center gap-4"
            style={{
              background: "rgb(var(--bg-1) / 0.85)",
              border: "1px solid rgba(255, 255, 255, 0.06)",
            }}
          >
            <div className="w-16 h-16 rounded-2xl bg-white/[0.04] flex items-center justify-center text-gray-500">
              <Camera size={32} />
            </div>
            <h3 className="text-white font-bold text-lg">Belum Ada Foto</h3>
            <p className="text-gray-400 text-xs leading-relaxed max-w-xs">
              Kirimkan foto ke bot Telegram{" "}
              <a
                href="https://t.me/inimyvideo_bot"
                target="_blank"
                rel="noreferrer"
                className="text-cyan-400 font-semibold underline"
              >
                @inimyvideo_bot
              </a>{" "}
              di chat pribadi, lalu tekan tombol Refresh untuk memunculkannya di sini.
            </p>
            <div className="flex items-center gap-2.5 mt-2">
              <a
                href="https://t.me/inimyvideo_bot"
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-cyan-400 hover:text-white border border-cyan-500/40 hover:bg-cyan-500/10 transition-all flex items-center gap-1.5"
              >
                <Send size={13} />
                <span>Kirim Foto</span>
              </a>
              <button
                onClick={fetchPhotos}
                className="px-5 py-2.5 rounded-xl text-black text-xs font-bold transition-all cursor-pointer"
                style={{ background: "#00e5ff" }}
              >
                Refresh Vault
              </button>
            </div>
          </div>
        )}

        {/* Photo Masonry Grid */}
        {!loading && !error && filteredPhotos.length > 0 && (
          <div className="columns-2 sm:columns-3 md:columns-4 lg:columns-5 xl:columns-6 gap-3 space-y-3">
            {filteredPhotos.map((photo, i) => (
              <motion.div
                key={photo.id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.03, 0.3) }}
                className="relative group break-inside-avoid rounded-2xl overflow-hidden cursor-pointer transition-all duration-300"
                style={{
                  background: "rgb(var(--bg-1) / 0.85)",
                  border: "1px solid rgba(255, 255, 255, 0.06)",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = "rgba(0, 229, 255, 0.4)";
                  e.currentTarget.style.boxShadow =
                    "0 16px 40px rgba(0, 0, 0, 0.6), 0 0 25px rgba(0, 229, 255, 0.15)";
                  e.currentTarget.style.transform = "translateY(-3px)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.06)";
                  e.currentTarget.style.boxShadow = "none";
                  e.currentTarget.style.transform = "translateY(0)";
                }}
                onClick={() => setSelectedIndex(i)}
              >
                <img
                  src={photo.url}
                  alt={photo.caption || `Foto ${i + 1}`}
                  className="w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  loading="lazy"
                  decoding="async"
                />

                {/* Hover Overlay */}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center pointer-events-none">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center"
                    style={{
                      background: "#00e5ff",
                      boxShadow: "0 0 20px rgba(0, 229, 255, 0.6)",
                    }}
                  >
                    <ZoomIn size={20} className="text-black" />
                  </div>
                </div>

                {/* Action Buttons: Download & Delete */}
                <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 z-20">
                  <button
                    type="button"
                    onClick={(e) => handleDownload(photo, e)}
                    disabled={downloadingId === photo.id}
                    className="p-2 rounded-xl text-gray-200 hover:text-cyan-300 active:scale-95 transition-all shadow-xl cursor-pointer opacity-90 sm:opacity-0 sm:group-hover:opacity-100 disabled:opacity-50"
                    style={{
                      background: "rgba(0, 0, 0, 0.75)",
                      backdropFilter: "blur(8px)",
                      border: "1px solid rgba(0, 229, 255, 0.3)",
                    }}
                    title="Unduh foto ini"
                  >
                    {downloadingId === photo.id ? (
                      <Loader2 size={13} className="animate-spin text-cyan-400" />
                    ) : (
                      <Download size={13} className="text-cyan-400" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={(e) => deletePhoto(photo.id, e)}
                    className="p-2 rounded-xl text-neon-red opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-all cursor-pointer"
                    style={{
                      background: "rgba(0, 0, 0, 0.75)",
                      backdropFilter: "blur(8px)",
                      border: "1px solid rgba(139, 92, 246, 0.3)",
                    }}
                    title="Hapus foto permanen"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                {/* Caption */}
                {photo.caption && (
                  <div className="absolute bottom-0 inset-x-0 p-3 pt-6 bg-gradient-to-t from-black via-black/80 to-transparent">
                    <p className="text-xs text-gray-200 line-clamp-2 leading-tight">
                      {photo.caption}
                    </p>
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function PersonalPhotoPage({ onOpenSidebar }) {
  return (
    <VaultPinGate title="Foto Pribadi">
      <PersonalPhotoVault onOpenSidebar={onOpenSidebar} />
    </VaultPinGate>
  );
}
