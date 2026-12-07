import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Film,
  Search,
  X,
  Play,
  Flame,
  Clock,
  TrendingUp,
  Heart as HeartIcon,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import { getJavtifulList } from "../services/javtifulService";
import FavoriteButton from "../components/FavoriteButton";
import { filterBlockedItems } from "../utils/contentFilter";
import {
  usePersistentState,
  useScrollRestoration,
  getCachedFeed,
  setCachedFeed,
  resetScrollFor,
} from "../hooks/usePersistentState";

const SORT_OPTIONS = [
  { id: "popular_week", label: "Populer Minggu Ini", icon: Flame },
  { id: "added_today", label: "Terbaru", icon: Clock },
  { id: "most_viewed", label: "Terbanyak Ditonton", icon: TrendingUp },
  { id: "most_liked", label: "Terfavorit", icon: HeartIcon },
];

const CATEGORY_CHIPS = [
  { id: "", label: "Semua" },
  { id: "uncensored", label: "Uncensored" },
  { id: "reducing-mosaic", label: "Reducing Mosaic" },
  { id: "censored", label: "Censored" },
];

function JavtifulCard({ item, onClick }) {
  const [hovered, setHovered] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      onClick={() => onClick(item)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="group relative rounded-2xl overflow-hidden bg-neutral-900/90 border border-white/10 hover:border-amber-500/50 cursor-pointer transition-all duration-300 hover:-translate-y-1 shadow-lg flex flex-col justify-between"
    >
      <div className="relative aspect-video overflow-hidden bg-black">
        {hovered && item.preview_url ? (
          <video
            src={item.preview_url}
            autoPlay
            muted
            loop
            playsInline
            className="w-full h-full object-cover"
          />
        ) : item.cover_url ? (
          <img
            src={item.cover_url}
            alt={item.title}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-700">
            <Film size={28} />
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/25 pointer-events-none" />

        {/* Type + Quality Badge */}
        <div className="absolute top-2 left-2 flex items-center gap-1.5 z-10">
          <span className="px-2 py-0.5 rounded-md bg-amber-500 text-black font-black text-[9px] uppercase tracking-wider shadow">
            {item.quality || "HD"}
          </span>
          {item.type && (
            <span className="px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-md text-gray-200 font-semibold text-[9px] border border-white/10">
              {item.type}
            </span>
          )}
        </div>

        {/* Favorite Button */}
        <div className="absolute top-2 right-2 z-20" onClick={(e) => e.stopPropagation()}>
          <FavoriteButton
            item={{
              id: `javtiful_${item.id}`,
              title: item.title,
              cover_url: item.cover_url,
              link: `/javtiful/${encodeURIComponent(item.slug)}`,
              type: "JAV Streaming",
              source: "Javtiful",
            }}
          />
        </div>

        {/* Duration Pill */}
        {item.duration && (
          <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-mono text-white z-10">
            {item.duration}
          </span>
        )}

        {/* Play indicator on hover */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
          <div className="w-11 h-11 rounded-full bg-amber-500/90 flex items-center justify-center shadow-xl">
            <Play size={18} className="text-black fill-black ml-0.5" />
          </div>
        </div>
      </div>

      <div className="p-3 space-y-1">
        <h3 className="text-xs sm:text-sm font-semibold text-gray-100 line-clamp-2 group-hover:text-amber-400 transition-colors leading-snug">
          {item.title}
        </h3>
        {item.meta && (
          <p className="text-[10px] text-gray-500 font-mono truncate">{item.meta}</p>
        )}
      </div>
    </motion.div>
  );
}

export default function JavtifulPage() {
  const navigate = useNavigate();
  const [page, setPage] = usePersistentState("javtiful_page", 1);
  const [sort, setSort] = usePersistentState("javtiful_sort", "popular_week");
  const [category, setCategory] = usePersistentState("javtiful_category", "");
  const [search, setSearch] = usePersistentState("javtiful_search", "");
  const [searchInput, setSearchInput] = useState(search);

  const cacheKey = `javtiful:${page}:${sort}:${category}:${search}`;
  const cached = getCachedFeed(cacheKey);

  const [videos, setVideos] = useState(cached?.videos || []);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState(null);
  const [hasMore, setHasMore] = useState(cached?.hasMore ?? true);

  useScrollRestoration("javtiful", !loading);

  const fetchData = useCallback(async (forceRefresh = false) => {
    const key = `javtiful:${page}:${sort}:${category}:${search}`;
    if (!forceRefresh) {
      const hit = getCachedFeed(key);
      if (hit) {
        setVideos(hit.videos);
        setHasMore(hit.hasMore);
        setLoading(false);
        return;
      }
    }
    setLoading(true);
    setError(null);
    try {
      const res = await getJavtifulList({ page, search, sort, category });
      const cleanList = filterBlockedItems(res.videos || []);
      const more = Boolean(res.hasMore);
      setVideos(cleanList);
      setHasMore(more);
      setCachedFeed(key, { videos: cleanList, hasMore: more });
    } catch (err) {
      setError(err.response?.data?.error || err.message || "Gagal memuat katalog Javtiful.");
    } finally {
      setLoading(false);
    }
  }, [page, search, sort, category]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    resetScrollFor("javtiful");
    setSearch(searchInput.trim());
    setPage(1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen text-white pb-24 pt-6 md:pt-10 px-3.5 sm:px-6 md:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Hero */}
        <div className="glass-card p-5 sm:p-8 rounded-3xl border border-white/10 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold uppercase tracking-wider mb-2">
                <Sparkles size={12} /> JAV HD Streaming (Sub / Judul ID)
              </div>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-white font-display">
                Javtiful <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-orange-400 to-rose-400">Cinema</span>
              </h1>
              <p className="text-gray-400 text-xs sm:text-sm mt-1">
                Streaming JAV HD cepat langsung di pemutar bawaan dengan judul bahasa Indonesia.
              </p>
            </div>

            <form onSubmit={handleSearchSubmit} className="w-full md:w-80">
              <div className="relative">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Cari kode JAV, aktris, atau kata kunci..."
                  className="w-full bg-black/50 border border-white/10 focus:border-amber-500/50 text-white text-xs sm:text-sm pl-10 pr-9 py-2.5 rounded-full placeholder-gray-500 focus:outline-none transition-all"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      setSearch("");
                      setPage(1);
                    }}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Sort & Category Filters */}
          {!search && (
            <div className="relative z-10 mt-6 pt-5 border-t border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 sm:pb-0">
                {SORT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = sort === opt.id && !category;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setCategory("");
                        setSort(opt.id);
                        setPage(1);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                        active
                          ? "bg-amber-500 text-black shadow-lg shadow-amber-500/25"
                          : "bg-white/5 text-gray-300 hover:text-white hover:bg-white/10"
                      }`}
                    >
                      <Icon size={12} />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                {CATEGORY_CHIPS.map((chip) => {
                  const active = category === chip.id && chip.id !== "";
                  return (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => {
                        setCategory(chip.id);
                        setPage(1);
                      }}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap transition-all cursor-pointer border ${
                        active
                          ? "bg-rose-600/20 text-rose-300 border-rose-500/40"
                          : "bg-white/[0.03] text-gray-400 border-white/10 hover:text-white"
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Content */}
        {loading ? (
          <div className="py-32 flex flex-col items-center justify-center gap-3">
            <Loader2 size={36} className="text-amber-400 animate-spin" />
            <p className="text-xs text-gray-400 font-mono tracking-wider uppercase">
              Memuat Video Javtiful...
            </p>
          </div>
        ) : error ? (
          <div className="py-20 text-center glass-card p-8 rounded-3xl max-w-md mx-auto border border-rose-500/20 space-y-3">
            <AlertCircle size={36} className="text-rose-400 mx-auto" />
            <h3 className="font-bold text-white">Gagal Memuat</h3>
            <p className="text-xs text-gray-400">{error}</p>
            <button
              onClick={fetchData}
              className="px-5 py-2 rounded-xl bg-amber-500 text-black font-bold text-xs cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        ) : videos.length === 0 ? (
          <div className="py-24 text-center glass-card rounded-3xl p-8 max-w-md mx-auto">
            <Film size={36} className="text-gray-600 mx-auto mb-3" />
            <p className="text-sm font-bold text-white">Video Tidak Ditemukan</p>
            <p className="text-xs text-gray-400 mt-1">
              Coba ubah kata kunci pencarian atau pilih kategori lain.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-5">
            {videos.map((v) => (
              <JavtifulCard
                key={v.id}
                item={v}
                onClick={(item) => navigate(`/javtiful/${encodeURIComponent(item.slug)}`)}
              />
            ))}
          </div>
        )}

        {/* Pagination */}
        {!loading && videos.length > 0 && (
          <div className="flex items-center justify-center gap-3 pt-4">
            <button
              type="button"
              onClick={() => {
                resetScrollFor("javtiful");
                setPage((p) => Math.max(1, p - 1));
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              disabled={page <= 1}
              className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-30 border border-white/10 text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft size={15} /> Prev
            </button>
            <span className="px-4 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono text-xs font-bold">
              Halaman {page}
            </span>
            <button
              type="button"
              onClick={() => {
                resetScrollFor("javtiful");
                setPage((p) => p + 1);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              disabled={!hasMore}
              className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-30 border border-white/10 text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              Next <ChevronRight size={15} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
