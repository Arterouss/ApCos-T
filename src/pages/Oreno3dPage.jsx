import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  Flame,
  Clock,
  Heart,
  TrendingUp,
  Box,
  Sparkles,
  Tag,
  X,
  Film,
  AlertTriangle,
} from "lucide-react";
import { getOreno3dList } from "../services/oreno3dService";
import SearchBar from "../components/SearchBar";
import MediaCard from "../components/ui/MediaCard";
import {
  CatalogHeader,
  MediaSkeletonGrid,
  CatalogPagination,
} from "../components/ui/CatalogKit";
import {
  usePersistentState,
  useScrollRestoration,
  getCachedFeed,
  setCachedFeed,
  resetScrollFor,
} from "../hooks/usePersistentState";

const SORT_OPTIONS = [
  { id: "hot", label: "Trending", icon: Flame },
  { id: "latest", label: "Terbaru", icon: Clock },
  { id: "favorites", label: "Favorit", icon: Heart },
  { id: "popularity", label: "Populer", icon: TrendingUp },
];

const QUICK_FILTERS = [
  { type: "origin", id: "3", label: "Vtuber" },
  { type: "origin", id: "319", label: "Blue Archive" },
  { type: "origin", id: "276", label: "Genshin Impact" },
  { type: "origin", id: "449", label: "Zenless Zone Zero" },
  { type: "origin", id: "120", label: "Konosuba" },
  { type: "origin", id: "44", label: "Pokemon" },
  { type: "character", id: "4", label: "Hatsune Miku" },
  { type: "character", id: "48", label: "Original" },
  { type: "character", id: "1884", label: "Asuna" },
  { type: "character", id: "552", label: "Aqua" },
  { type: "character", id: "1380", label: "Houshou Marine" },
  { type: "tag", id: "2", label: "Uncensored / H" },
  { type: "tag", id: "48", label: "Mind Control" },
];

export default function Oreno3dPage() {
  const [page, setPage] = usePersistentState("oreno3d_page", 1);
  const [sort, setSort] = usePersistentState("oreno3d_sort", "hot");
  const [searchQuery, setSearchQuery] = usePersistentState("oreno3d_search", "");
  const [debouncedQuery, setDebouncedQuery] = usePersistentState("oreno3d_debounced", "");
  const [activeFilter, setActiveFilter] = usePersistentState("oreno3d_filter", null);

  const filterKey = activeFilter ? `${activeFilter.type}:${activeFilter.id}` : "";
  const cacheKey = `oreno3d:${page}:${sort}:${debouncedQuery}:${filterKey}`;
  const cached = getCachedFeed(cacheKey);

  const [videos, setVideos] = useState(cached?.videos || []);
  const [totalPages, setTotalPages] = useState(cached?.totalPages || 1);
  const [hasMore, setHasMore] = useState(cached?.hasMore ?? true);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState(null);

  const prevFilterSigRef = useRef(`${sort}|${debouncedQuery}|${filterKey}`);

  useScrollRestoration("oreno3d", !loading);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery, setDebouncedQuery]);

  const fetchData = useCallback(
    async (pageNum, sortVal, queryVal, filterObj, force = false) => {
      const fKey = filterObj ? `${filterObj.type}:${filterObj.id}` : "";
      const key = `oreno3d:${pageNum}:${sortVal}:${queryVal}:${fKey}`;
      if (!force) {
        const hit = getCachedFeed(key);
        if (hit) {
          setVideos(hit.videos);
          setTotalPages(hit.totalPages);
          setHasMore(hit.hasMore);
          setLoading(false);
          return;
        }
      }

      setLoading(true);
      setError(null);
      try {
        const res = await getOreno3dList({
          page: pageNum,
          sort: sortVal,
          search: queryVal,
          tag: filterObj?.type === "tag" ? filterObj.id : "",
          character: filterObj?.type === "character" ? filterObj.id : "",
          origin: filterObj?.type === "origin" ? filterObj.id : "",
        });
        const list = res?.videos || [];
        const tp = res?.totalPages || pageNum;
        const more = Boolean(res?.hasMore);
        setVideos(list);
        setTotalPages(tp);
        setHasMore(more);
        setCachedFeed(key, { videos: list, totalPages: tp, hasMore: more });
      } catch (err) {
        setError(err.response?.data?.error || err.message || "Gagal memuat katalog Oreno3D.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const sig = `${sort}|${debouncedQuery}|${filterKey}`;
    if (prevFilterSigRef.current !== sig) {
      prevFilterSigRef.current = sig;
      resetScrollFor("oreno3d");
      setPage(1);
      fetchData(1, sort, debouncedQuery, activeFilter);
      return;
    }
    fetchData(page, sort, debouncedQuery, activeFilter);
  }, [page, sort, debouncedQuery, activeFilter, filterKey, fetchData, setPage]);

  const handleFilterClick = (item) => {
    resetScrollFor("oreno3d");
    setSearchQuery("");
    if (activeFilter?.type === item.type && activeFilter?.id === item.id) {
      setActiveFilter(null);
    } else {
      setActiveFilter(item);
    }
    setPage(1);
  };

  const handleReset = () => {
    resetScrollFor("oreno3d");
    setActiveFilter(null);
    setSearchQuery("");
    setSort("hot");
    setPage(1);
  };

  const handlePageChange = (nextPage) => {
    if (nextPage < 1 || nextPage === page || loading) return;
    resetScrollFor("oreno3d");
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const subtitle = debouncedQuery
    ? `Hasil pencarian untuk "${debouncedQuery}"`
    : activeFilter
      ? `Filter aktif: ${activeFilter.label}`
      : "Koleksi 3D MMD, animasi anime 3D, dan render Iwara terkurasi dari oreno3d.com.";

  return (
    <div className="min-h-screen text-white pb-24 pt-5 md:pt-7 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <CatalogHeader
          badge="3D MMD & Anime Video"
          icon={Box}
          title="Oreno3D Studio"
          subtitle={subtitle}
          searchSlot={
            <SearchBar
              value={searchQuery}
              onChange={(val) => {
                setSearchQuery(val);
                if (val && activeFilter) setActiveFilter(null);
              }}
              placeholder="Cari karakter, seri anime, atau tag (Jepang/EN)..."
            />
          }
        >
          <div className="space-y-3">
            {/* Sort Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
                {SORT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = sort === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSort(opt.id)}
                      className={`chip ${active ? "chip-active" : ""}`}
                    >
                      <Icon size={12} />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              {(activeFilter || searchQuery || sort !== "hot") && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="chip border-rose-500/30 text-rose-400"
                >
                  <X size={12} />
                  <span>Reset Filter</span>
                </button>
              )}
            </div>

            {/* Popular Series, Characters & Tags */}
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 inline-flex items-center gap-1 mr-1 shrink-0">
                <Tag size={12} className="text-accent-soft" /> Populer:
              </span>
              {QUICK_FILTERS.map((f) => {
                const active = activeFilter?.type === f.type && activeFilter?.id === f.id;
                return (
                  <button
                    key={`${f.type}-${f.id}`}
                    type="button"
                    onClick={() => handleFilterClick(f)}
                    className={`chip ${active ? "chip-active" : ""}`}
                  >
                    {f.type === "origin" && <Sparkles size={11} />}
                    <span>{f.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </CatalogHeader>

        {loading ? (
          <MediaSkeletonGrid variant="video" count={12} />
        ) : error ? (
          <div className="py-16 text-center media-card rounded-3xl p-8 max-w-md mx-auto space-y-3">
            <AlertTriangle size={36} className="text-rose-400 mx-auto" />
            <h3 className="font-bold text-white">Gagal Memuat Oreno3D</h3>
            <p className="text-xs text-gray-400">{error}</p>
            <button
              type="button"
              onClick={() => fetchData(page, sort, debouncedQuery, activeFilter, true)}
              className="btn-primary text-xs"
            >
              Coba Lagi
            </button>
          </div>
        ) : videos.length === 0 ? (
          <div className="py-20 text-center media-card rounded-3xl p-8 max-w-md mx-auto space-y-3">
            <Film size={36} className="text-gray-500 mx-auto" />
            <h3 className="text-base font-bold text-white">Video Tidak Ditemukan</h3>
            <p className="text-xs text-gray-400">
              Coba ubah kata kunci pencarian atau pilih kategori lain.
            </p>
            <button type="button" onClick={handleReset} className="btn-ghost text-xs">
              Tampilkan Semua
            </button>
          </div>
        ) : (
          <>
            <div className="video-grid">
              {videos.map((v) => (
                <MediaCard
                  key={v.id}
                  variant="video"
                  to={`/oreno3d/${encodeURIComponent(v.id)}`}
                  image={v.thumbnail}
                  title={v.title}
                  badge={v.tags?.[0] || "3D MMD"}
                  views={v.views}
                  score={v.likes && v.likes !== "0" ? v.likes : undefined}
                  metaLeft={v.author || "Oreno3D"}
                  metaRight="3D MMD"
                  favItem={{
                    id: `oreno3d-${v.id}`,
                    link: `/oreno3d/${encodeURIComponent(v.id)}`,
                    title: v.title,
                    cover_url: v.thumbnail,
                    type: "3D Video",
                    source: "Oreno3D",
                  }}
                />
              ))}
            </div>

            <CatalogPagination
              page={page}
              totalPages={totalPages > 1 ? totalPages : undefined}
              hasMore={hasMore}
              loading={loading}
              onPageChange={handlePageChange}
            />
          </>
        )}
      </div>
    </div>
  );
}
