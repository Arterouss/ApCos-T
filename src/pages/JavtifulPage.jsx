import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Film,
  Search,
  X,
  Flame,
  Clock,
  TrendingUp,
  Heart as HeartIcon,
  AlertCircle,
  Clapperboard,
} from "lucide-react";
import { getJavtifulList } from "../services/javtifulService";
import MediaCard from "../components/ui/MediaCard";
import {
  CatalogHeader,
  MediaSkeletonGrid,
  CatalogPagination,
} from "../components/ui/CatalogKit";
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

  const fetchData = useCallback(
    async (forceRefresh = false) => {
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
    },
    [page, search, sort, category]
  );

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

  const handlePageChange = (nextPage) => {
    if (nextPage < 1 || nextPage === page || loading) return;
    resetScrollFor("javtiful");
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen text-white pb-24 pt-5 md:pt-7 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <CatalogHeader
          badge="JAV HD Streaming"
          icon={Clapperboard}
          title="Javtiful Cinema"
          subtitle={
            search
              ? `Menampilkan hasil pencarian untuk "${search}"`
              : "Streaming JAV HD cepat langsung di pemutar bawaan dengan pratinjau video instan."
          }
          searchSlot={
            <form onSubmit={handleSearchSubmit} className="relative">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari kode JAV, aktris, tag..."
                className="glass-input w-full py-2.5 pl-10 pr-9 text-xs sm:text-sm text-white placeholder-gray-500"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    resetScrollFor("javtiful");
                    setSearchInput("");
                    setSearch("");
                    setPage(1);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white cursor-pointer"
                  aria-label="Hapus pencarian"
                >
                  <X size={15} />
                </button>
              )}
            </form>
          }
        >
          {!search && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 sm:pb-0">
                {SORT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = sort === opt.id && !category;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        resetScrollFor("javtiful");
                        setCategory("");
                        setSort(opt.id);
                        setPage(1);
                      }}
                      className={`chip ${active ? "chip-active" : ""}`}
                    >
                      <Icon size={12} />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                {CATEGORY_CHIPS.map((chip) => {
                  const active = category === chip.id;
                  return (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => {
                        resetScrollFor("javtiful");
                        setCategory(chip.id);
                        setPage(1);
                      }}
                      className={`chip ${active ? "chip-active" : ""}`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </CatalogHeader>

        {loading ? (
          <MediaSkeletonGrid variant="video" count={12} />
        ) : error ? (
          <div className="py-16 text-center media-card p-8 rounded-3xl max-w-md mx-auto space-y-3">
            <AlertCircle size={36} className="text-rose-400 mx-auto" />
            <h3 className="font-bold text-white">Gagal Memuat</h3>
            <p className="text-xs text-gray-400">{error}</p>
            <button type="button" onClick={() => fetchData(true)} className="btn-primary text-xs">
              Coba Lagi
            </button>
          </div>
        ) : videos.length === 0 ? (
          <div className="py-20 text-center media-card rounded-3xl p-8 max-w-md mx-auto">
            <Film size={36} className="text-gray-500 mx-auto mb-3" />
            <p className="text-sm font-bold text-white">Video Tidak Ditemukan</p>
            <p className="text-xs text-gray-400 mt-1">
              Coba ubah kata kunci pencarian atau pilih kategori lain.
            </p>
          </div>
        ) : (
          <div className="video-grid">
            {videos.map((v) => (
              <MediaCard
                key={v.id}
                variant="video"
                onClick={() => navigate(`/javtiful/${encodeURIComponent(v.slug)}`)}
                image={v.cover_url}
                previewUrl={v.preview_url}
                title={v.title}
                badge={v.quality || "HD"}
                secondaryBadge={v.type}
                duration={v.duration}
                metaLeft={v.meta || "Javtiful"}
                metaRight="JAV HD"
                favItem={{
                  id: `javtiful_${v.id}`,
                  title: v.title,
                  cover_url: v.cover_url,
                  link: `/javtiful/${encodeURIComponent(v.slug)}`,
                  type: "JAV Streaming",
                  source: "Javtiful",
                }}
              />
            ))}
          </div>
        )}

        {!loading && videos.length > 0 && (
          <CatalogPagination
            page={page}
            hasMore={hasMore}
            loading={loading}
            onPageChange={handlePageChange}
          />
        )}
      </div>
    </div>
  );
}
