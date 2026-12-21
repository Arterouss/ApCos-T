import React, { useState, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Heart,
  Trash2,
  Film,
  Image as ImageIcon,
  Sparkles,
  ArrowRight,
  Search,
  X,
  ExternalLink,
  Book,
  Camera,
  Users,
  Download,
  Upload,
  Loader2,
  CheckCircle2,
  AlertCircle,
  FileDown,
  Cloud,
  RefreshCw,
  Folder,
  FolderPlus,
} from "lucide-react";
import { useFavorites } from "../hooks/useFavorites";
import { usePersistentState, useScrollRestoration } from "../hooks/usePersistentState";
import {
  getDownloadableUrl,
  getSafeFilename,
  downloadMedia,
  exportFavoritesAsJson,
  importFavoritesFromJson,
} from "../utils/downloadHelper";

const CATEGORIES = [
  { id: "all", label: "Semua", icon: Sparkles },
  { id: "video", label: "Cinema & Video", icon: Film },
  { id: "manga", label: "Manga & Doujin", icon: Book },
  { id: "cosplay", label: "Cosplay & Foto", icon: Camera },
  { id: "creator", label: "Creator", icon: Users },
];

export default function FavoritesPage({ onOpenSidebar }) {
  const {
    favorites,
    folders,
    createFolder,
    deleteFolder,
    setFavoriteFolder,
    removeFavorite,
    importFavorites,
    syncKey,
    syncStatus,
    syncNow,
  } = useFavorites();
  const [activeCategory, setActiveCategory] = usePersistentState("fav_category", "all");
  const [activeFolder, setActiveFolder] = usePersistentState("fav_folder", "__all__");
  const [newFolderName, setNewFolderName] = useState("");
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [searchQuery, setSearchQuery] = usePersistentState("fav_search", "");
  const [downloadingId, setDownloadingId] = useState(null);
  const [toast, setToast] = useState(null);
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [syncInput, setSyncInput] = useState(syncKey || "apicos-main");

  useScrollRestoration("favorites", true);

  const fileInputRef = useRef(null);
  const toastTimeoutRef = useRef(null);

  const showToast = (type, message) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToast({ type, message });
    toastTimeoutRef.current = setTimeout(() => {
      setToast(null);
    }, 3800);
  };

  const handleDownloadItem = async (e, fav) => {
    e.preventDefault();
    e.stopPropagation();

    const mediaUrl = getDownloadableUrl(fav);
    if (!mediaUrl) {
      showToast("error", "URL berkas atau gambar tidak ditemukan untuk item ini.");
      return;
    }

    const id = fav.id || fav.link;
    setDownloadingId(id);
    const filename = getSafeFilename(fav.title, mediaUrl, fav.type);

    showToast("info", `Memulai download ${fav.title?.slice(0, 25) || "media"}...`);

    try {
      await downloadMedia(mediaUrl, filename, {
        referer: fav.referer || (fav.link?.startsWith("http") ? fav.link : ""),
      });
      showToast("success", `Berhasil mengunduh "${fav.title?.slice(0, 25) || filename}"!`);
    } catch (err) {
      console.error("Gagal download media:", err);
      showToast("error", `Gagal mengunduh: ${err.message || "Kesalahan jaringan"}`);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleExportBackup = () => {
    try {
      exportFavoritesAsJson(favorites);
      showToast("success", `Berhasil mengekspor ${favorites.length} item favorit.`);
    } catch (err) {
      showToast("error", err.message);
    }
  };

  const handleImportClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const parsedItems = await importFavoritesFromJson(file);
      const added = importFavorites(parsedItems);
      showToast(
        "success",
        `Berhasil memuat ${parsedItems.length} item (${added} baru ditambahkan)!`
      );
    } catch (err) {
      showToast("error", err.message);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const filteredFavorites = useMemo(() => {
    return favorites.filter((fav) => {
      // Filter by search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = (fav.title || "").toLowerCase().includes(q);
        const matchType = (fav.type || "").toLowerCase().includes(q);
        const matchSource = (fav.source || "").toLowerCase().includes(q);
        const matchFolder = (fav.folder || "").toLowerCase().includes(q);
        if (!matchTitle && !matchType && !matchSource && !matchFolder) return false;
      }

      // Filter by custom folder
      if (activeFolder === "__none__" && fav.folder) return false;
      if (activeFolder !== "__all__" && activeFolder !== "__none__" && fav.folder !== activeFolder) {
        return false;
      }

      // Filter by category
      if (activeCategory === "all") return true;

      const type = (fav.type || "").toLowerCase();
      const source = (fav.source || "").toLowerCase();

      if (activeCategory === "video") {
        return (
          type.includes("video") ||
          type.includes("jav") ||
          type.includes("hentai") ||
          type.includes("3d") ||
          type.includes("reels") ||
          source.includes("cavporn") ||
          source.includes("hentaiplay") ||
          source.includes("porn3dx") ||
          source.includes("jav.guru") ||
          source.includes("javtiful") ||
          source.includes("oreno3d")
        );
      }

      if (activeCategory === "manga") {
        return (
          type.includes("manga") ||
          type.includes("doujin") ||
          type.includes("komik") ||
          source.includes("nhentai") ||
          source.includes("doujin")
        );
      }

      if (activeCategory === "cosplay") {
        return (
          type.includes("cosplay") ||
          type.includes("album") ||
          type.includes("foto") ||
          type.includes("r34 image") ||
          source.includes("cosplay") ||
          source.includes("realbooru") ||
          source.includes("rule34")
        );
      }

      if (activeCategory === "creator") {
        return (
          type.includes("creator") ||
          source.includes("coomer") ||
          source.includes("fapello") ||
          source.includes("pawchive") ||
          source.includes("kemono")
        );
      }

      return true;
    });
  }, [favorites, activeCategory, activeFolder, searchQuery]);

  const handleAddFolder = (e) => {
    e.preventDefault();
    const name = newFolderName.trim();
    if (!name) return;
    if (createFolder(name)) {
      setActiveFolder(name);
      setNewFolderName("");
      setShowNewFolder(false);
      showToast("success", `Folder "${name}" ditambahkan.`);
    }
  };

  return (
    <div className="min-h-screen text-white pt-6 md:pt-10 px-4 sm:px-6 md:px-8 pb-24 relative overflow-hidden bg-surface">
      {/* ── Background Aurora Glow ───────────────────────────────────── */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[55vw] h-[55vw] rounded-full bg-rose-600/[0.06] blur-[160px]" />
        <div className="absolute top-[30%] right-[-10%] w-[50vw] h-[50vw] rounded-full bg-pink-600/[0.05] blur-[170px]" />
      </div>

      {/* ── Toast Notification ────────────────────────────────────────── */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -24, scale: 0.95 }}
            className={`fixed top-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-2xl text-xs sm:text-sm font-medium backdrop-blur-xl border ${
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

      <div className="relative z-10 max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 border-b border-white/[0.06] pb-8">
          <div>
            <div
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider mb-3"
              style={{
                background: "rgba(225, 29, 72, 0.1)",
                border: "1px solid rgba(225, 29, 72, 0.2)",
                color: "#fb7185",
              }}
            >
              <Heart size={12} className="fill-[#fb7185]" />
              Koleksi Pribadi
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-rose-500 via-pink-500 to-red-500">
                Favorit Saya
              </span>
            </h1>
            <p className="text-gray-400 text-xs sm:text-sm max-w-lg leading-relaxed mt-1.5">
              Koleksi video, anime, cosplay, manga, dan creator favorit Anda yang disimpan di seluruh menu aplikasi.
            </p>
          </div>

          {/* Action Header: Total & Backup Export/Import */}
          <div className="flex flex-wrap items-center gap-2.5 self-stretch sm:self-auto justify-between sm:justify-end">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleImportFile}
              accept=".json"
              className="hidden"
            />

            <div
              className="px-3.5 py-2 rounded-xl text-xs font-mono font-semibold text-gray-300"
              style={{
                background: "rgba(255, 255, 255, 0.03)",
                border: "1px solid rgba(255, 255, 255, 0.06)",
              }}
            >
              Total: <span className="text-neon-red font-bold">{favorites.length}</span> item
            </div>

            <button
              type="button"
              onClick={() => {
                setSyncInput(syncKey || "apicos-main");
                setShowSyncModal(true);
              }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                syncStatus === "error"
                  ? "text-rose-300 bg-rose-500/10 border-rose-500/25 hover:bg-rose-500/20"
                  : syncStatus === "syncing"
                  ? "text-cyan-300 bg-cyan-500/10 border-cyan-500/25"
                  : "text-emerald-300 bg-emerald-500/10 border-emerald-500/25 hover:bg-emerald-500/20"
              }`}
              title={`Cloud Sync (Kode: ${syncKey})`}
            >
              {syncStatus === "syncing" ? (
                <RefreshCw size={13} className="animate-spin" />
              ) : (
                <Cloud size={13} />
              )}
              <span className="hidden sm:inline">
                {syncStatus === "syncing"
                  ? "Menyinkronkan..."
                  : syncStatus === "error"
                  ? "Sync Gagal"
                  : "Cloud Sync"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleImportClick}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-gray-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition-all cursor-pointer"
              title="Impor Cadangan Favorit (JSON)"
            >
              <Upload size={13} className="text-amber-400" />
              <span className="hidden sm:inline">Impor</span>
            </button>

            {favorites.length > 0 && (
              <button
                type="button"
                onClick={handleExportBackup}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-gray-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition-all cursor-pointer"
                title="Unduh Cadangan Seluruh Favorit (.json)"
              >
                <FileDown size={13} className="text-cyan-400" />
                <span className="hidden sm:inline">Ekspor JSON</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter Controls (Search & Category Chips) */}
        {favorites.length > 0 && (
          <div className="mb-8 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              {/* Category Filter Chips */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const isActive = activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => setActiveCategory(cat.id)}
                      className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                        isActive
                          ? "bg-rose-600 text-white shadow-lg shadow-rose-600/30 border border-rose-500"
                          : "glass-card text-gray-300 hover:text-white border border-white/5 hover:border-white/20"
                      }`}
                    >
                      <Icon size={13} className={isActive ? "text-white" : "text-gray-400"} />
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Search Bar */}
              <div className="relative min-w-[200px] sm:w-64">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari favorit..."
                  className="w-full pl-9 pr-8 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-rose-500/50 transition-all"
                />
                <Search size={14} className="absolute left-3 top-2.5 text-gray-400 pointer-events-none" />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-2.5 text-gray-400 hover:text-white"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* Custom Folder / Collection Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 inline-flex items-center gap-1 mr-1">
                <Folder size={12} className="text-accent-soft" /> Folder:
              </span>
              <button
                type="button"
                onClick={() => setActiveFolder("__all__")}
                className={`chip ${activeFolder === "__all__" ? "chip-active" : ""}`}
              >
                Semua ({favorites.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveFolder("__none__")}
                className={`chip ${activeFolder === "__none__" ? "chip-active" : ""}`}
              >
                Tanpa Folder
              </button>
              {folders.map((folder) => {
                const count = favorites.filter((f) => f.folder === folder).length;
                const active = activeFolder === folder;
                return (
                  <div
                    key={folder}
                    className={`inline-flex items-center rounded-full border text-xs font-semibold transition-all ${
                      active
                        ? "bg-accent text-[#fff] border-accent"
                        : "bg-surface-50 text-gray-300 border-white/10 hover:border-white/25"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveFolder(folder)}
                      className="pl-3 pr-1.5 py-1 cursor-pointer"
                    >
                      {folder} ({count})
                    </button>
                    <button
                      type="button"
                      aria-label={`Hapus folder ${folder}`}
                      onClick={() => {
                        deleteFolder(folder);
                        if (activeFolder === folder) setActiveFolder("__all__");
                        showToast("info", `Folder "${folder}" dihapus.`);
                      }}
                      className={`pr-2 pl-0.5 py-1 cursor-pointer ${
                        active ? "text-white/80 hover:text-white" : "text-gray-500 hover:text-rose-400"
                      }`}
                    >
                      <X size={12} />
                    </button>
                  </div>
                );
              })}

              {showNewFolder ? (
                <form onSubmit={handleAddFolder} className="inline-flex items-center gap-1">
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="Nama folder..."
                    maxLength={32}
                    autoFocus
                    className="h-7 px-2.5 rounded-full bg-surface-200 border border-accent/40 text-xs text-white placeholder-gray-500 focus:outline-none w-32"
                  />
                  <button
                    type="submit"
                    className="h-7 px-2.5 rounded-full bg-accent text-[#fff] text-[11px] font-bold cursor-pointer"
                  >
                    Tambah
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewFolder(false);
                      setNewFolderName("");
                    }}
                    className="p-1 text-gray-400 hover:text-white cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowNewFolder(true)}
                  className="chip border-dashed border-white/20 text-gray-300 hover:text-white"
                >
                  <FolderPlus size={12} />
                  <span>Folder Baru</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Content Grid or Empty States */}
        {favorites.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center py-28 rounded-3xl max-w-md mx-auto text-center p-8"
            style={{
              background: "rgb(var(--bg-1) / 0.85)",
              border: "1px solid rgba(255, 255, 255, 0.06)",
            }}
          >
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4"
              style={{
                background: "rgba(139, 92, 246, 0.1)",
                border: "1px solid rgba(139, 92, 246, 0.25)",
              }}
            >
              <Heart size={32} className="text-neon-red opacity-60" />
            </div>
            <h2 className="text-lg font-bold text-white mb-2">Belum Ada Favorit</h2>
            <p className="text-gray-400 text-xs mb-6">
              Tekan ikon hati di halaman konten, video, cosplay, atau anime mana saja untuk menyimpannya ke koleksi Anda.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/"
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer flex items-center gap-2"
                style={{
                  background: "linear-gradient(135deg, #8b5cf6, #6366f1)",
                  boxShadow: "0 4px 20px rgba(139, 92, 246, 0.4)",
                }}
              >
                <span>Jelajahi Beranda</span>
                <ArrowRight size={14} />
              </Link>

              <button
                type="button"
                onClick={handleImportClick}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-gray-300 hover:text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 transition-all cursor-pointer flex items-center gap-2"
                title="Impor dari cadangan JSON"
              >
                <Upload size={14} className="text-amber-400" />
                <span>Pulihkan Cadangan</span>
              </button>
            </div>
          </div>
        ) : filteredFavorites.length === 0 ? (
          <div className="text-center py-20 glass-card rounded-2xl border border-white/5 max-w-md mx-auto p-6">
            <Search size={32} className="text-gray-500 mx-auto mb-3" />
            <p className="text-sm font-semibold text-white mb-1">Tidak Ditemukan</p>
            <p className="text-xs text-gray-400">Tidak ada favorit yang cocok dengan kata kunci atau filter ini.</p>
          </div>
        ) : (
          <div className="masonry-grid">
            {filteredFavorites.map((fav, i) => {
              const isExternal = fav.link && fav.link.startsWith("http");
              const CardWrapper = isExternal ? "a" : Link;
              const linkProps = isExternal
                ? { href: fav.link, target: "_blank", rel: "noopener noreferrer" }
                : { to: fav.link || "#" };
              const isDownloading = downloadingId === (fav.id || fav.link);

              const typeLower = (fav.type || "").toLowerCase();
              const isManga = typeLower.includes("manga") || typeLower.includes("doujin");
              const isVideo =
                typeLower.includes("video") ||
                typeLower.includes("jav") ||
                typeLower.includes("hentai") ||
                typeLower.includes("3d");

              const frameAspect = isVideo
                ? "aspect-video"
                : isManga
                  ? "aspect-[2/3]"
                  : "";

              return (
                <article
                  key={fav.id || fav.link || i}
                  className="masonry-item media-card relative group overflow-hidden flex flex-col"
                >
                  {/* Action Buttons: Download & Delete */}
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 z-20">
                    <button
                      type="button"
                      onClick={(e) => handleDownloadItem(e, fav)}
                      disabled={isDownloading}
                      className="p-2 rounded-xl bg-[rgb(0_0_0/0.65)] hover:bg-[rgb(0_0_0/0.85)] backdrop-blur-md border border-[rgb(255_255_255/0.14)] text-[#fff] active:scale-95 transition-all cursor-pointer opacity-90 sm:opacity-0 sm:group-hover:opacity-100 disabled:opacity-50"
                      title="Unduh Berkas Media / Sampul"
                    >
                      {isDownloading ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Download size={14} />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        removeFavorite(fav.id || fav.link);
                      }}
                      className="p-2 rounded-xl bg-[rgb(0_0_0/0.65)] hover:bg-rose-600 backdrop-blur-md border border-[rgb(255_255_255/0.14)] text-[#fff] active:scale-95 transition-all cursor-pointer opacity-90 sm:opacity-0 sm:group-hover:opacity-100"
                      title="Hapus dari Favorit"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <CardWrapper {...linkProps} className="flex flex-col flex-1">
                    <div className={`relative w-full overflow-hidden bg-surface-200 ${frameAspect || "min-h-[160px]"}`}>
                      {fav.cover_url ? (
                        <img
                          src={fav.cover_url}
                          alt={fav.title}
                          className={`${
                            frameAspect ? "w-full h-full object-cover" : "w-full h-auto block object-cover"
                          } transition-transform duration-500 md:group-hover:scale-105`}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                        />
                      ) : (
                        <div className="w-full h-44 flex items-center justify-center bg-surface-200">
                          {isManga ? (
                            <Book size={28} className="text-gray-500" />
                          ) : typeLower.includes("creator") ? (
                            <Users size={28} className="text-gray-500" />
                          ) : (
                            <Film size={28} className="text-gray-500" />
                          )}
                        </div>
                      )}

                      <div className="pointer-events-none absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-lg text-[10px] font-bold text-[#fff] uppercase tracking-wider bg-[rgb(0_0_0/0.65)] backdrop-blur-md border border-[rgb(255_255_255/0.14)]">
                        {fav.type || "Favorit"}
                      </div>
                    </div>

                    <div className="p-3 sm:p-3.5 bg-surface-50 flex-1 flex flex-col justify-between gap-2">
                      <h3 className="text-[13px] sm:text-[13.5px] font-semibold text-gray-100 line-clamp-2 leading-snug group-hover:text-accent-soft transition-colors">
                        {fav.title || "Tanpa Judul"}
                      </h3>
                      <div className="pt-1.5 border-t border-white/[0.05] text-[10.5px] text-gray-500 font-medium flex items-center justify-between gap-2">
                        <span className="truncate">{fav.source || "Favorit"}</span>
                        {isExternal && <ExternalLink size={11} className="text-gray-400 shrink-0" />}
                      </div>
                    </div>
                  </CardWrapper>
                  {/* Inline Folder Assign */}
                  <div className="px-3 pb-2.5 bg-surface-50 flex items-center gap-1.5">
                    <Folder size={11} className="text-gray-500 shrink-0" />
                    <select
                      aria-label={`Pilih folder untuk ${fav.title || "favorit"}`}
                      value={fav.folder || ""}
                      onChange={(e) => {
                        setFavoriteFolder(fav.id || fav.link, e.target.value);
                        showToast(
                          "success",
                          e.target.value
                            ? `Dipindahkan ke folder "${e.target.value}".`
                            : "Dikeluarkan dari folder."
                        );
                      }}
                      className="w-full bg-surface-200 border border-white/[0.07] rounded-lg px-2 py-1 text-[10.5px] text-gray-300 focus:outline-none focus:border-accent/40 cursor-pointer"
                    >
                      <option value="">Tanpa Folder</option>
                      {folders.map((folder) => (
                        <option key={folder} value={folder}>
                          {folder}
                        </option>
                      ))}
                    </select>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Cloud Sync Modal ──────────────────────────────────────────── */}
      <AnimatePresence>
        {showSyncModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setShowSyncModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md rounded-3xl p-6 bg-surface-50 border border-white/10 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                    <Cloud size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Cloud Sync Favorit</h3>
                    <p className="text-[11px] text-gray-400">
                      Samakan koleksi favorit antara HP & Laptop via MongoDB
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSyncModal(false)}
                  className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-gray-300 block">
                  Kode Sync (Gunakan kode yang sama di perangkat lain)
                </label>
                <input
                  type="text"
                  value={syncInput}
                  onChange={(e) => setSyncInput(e.target.value)}
                  placeholder="Contoh: apicos-main atau nama unik Anda"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/10 focus:border-emerald-500/50 text-xs sm:text-sm text-white font-mono outline-none"
                />
                <p className="text-[11px] text-gray-500 leading-relaxed">
                  Kode aktif saat ini: <span className="text-emerald-400 font-mono">{syncKey}</span>. Perubahan favorit akan otomatis tersimpan ke cloud.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSyncModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-300 hover:text-white bg-white/5 hover:bg-white/10 transition-all cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const updated = await syncNow(syncInput);
                    setShowSyncModal(false);
                    showToast("success", `Sinkronisasi berhasil (${updated?.length || 0} item favorit).`);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-black bg-emerald-400 hover:bg-emerald-300 transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw size={13} />
                  <span>Sinkronkan Sekarang</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
