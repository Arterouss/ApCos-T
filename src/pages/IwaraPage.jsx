import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  Flame,
  Clock,
  Heart,
  TrendingUp,
  Eye,
  Film,
  Tag,
  X,
  AlertTriangle,
  Sparkles,
} from "lucide-react";
import { getIwaraList } from "../services/iwaraService";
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
import { filterBlockedItems, filterBlockedTags } from "../utils/contentFilter";

const SORT_OPTIONS = [
  { id: "trending", label: "Trending", icon: Flame },
  { id: "latest", label: "Terbaru", icon: Clock },
  { id: "popularity", label: "Populer", icon: TrendingUp },
  { id: "likes", label: "Disukai", icon: Heart },
  { id: "views", label: "Dilihat", icon: Eye },
];

const RATING_OPTIONS = [
  { id: "all", label: "Semua" },
  { id: "general", label: "Umum" },
  { id: "ecchi", label: "R-18" },
];

const QUICK_TAGS = filterBlockedTags([
  "mmd",
  "3d",
  "anime",
  "genshin_impact",
  "honkai_star_rail",
  "blue_archive",
  "vtuber",
  "blender",
  "dance",
]);

const formatCount = (n) => {
  const num = Number(n);
  if (!Number.isFinite(num)) return n;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
};

export default function IwaraPage() {
  const [page, setPage] = usePersistentState("iwara_page", 1);
  const [sort, setSort] = usePersistentState("iwara_sort", "trending");
  const [rating, setRating] = usePersistentState("iwara_rating", "all");
  const [searchQuery, setSearchQuery] = usePersistentState("iwara_search", "");
  const [debouncedQuery, setDebouncedQuery] = usePersistentState("iwara_debounced", "");
  const [activeTag, setActiveTag] = usePersistentState("iwara_tag", "");

  const cacheKey = `iwara:${page}:${sort}:${rating}:${debouncedQuery}:${activeTag}`;
  const cached = getCachedFeed(cacheKey);

  const [videos, setVideos] = useState(cached?.videos || []);
  const [totalPages, setTotalPages] = useState(cached?.totalPages || 1);
  const [hasMore, setHasMore] = useState(cached?.hasMore ?? true);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState(null);

  const prevSigRef = useRef(`${sort}|${rating}|${debouncedQuery}|${activeTag}`);

  useScrollRestoration("iwara", !loading);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery, setDebouncedQuery]);

  const fetchData = useCallback(
    async (pageNum, sortVal, ratingVal, queryVal, tagVal, force = false) => {
      const key = `iwara:${pageNum}:${sortVal}:${ratingVal}:${queryVal}:${tagVal}`;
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
        const res = await getIwaraList({
          page: pageNum,
          sort: sortVal,
          rating: ratingVal,
          search: queryVal,
          tag: tagVal,
        });
        const list = filterBlockedItems(res?.videos || []);
        const tp = res?.totalPages || pageNum;
        const more = Boolean(res?.hasMore);
        setVideos(list);
        setTotalPages(tp);
        setHasMore(more);
        setCachedFeed(key, { videos: list, totalPages: tp, hasMore: more });
      } catch (err) {
        setError(
          err.response?.data?.error ||
            err.message ||
            "Gagal memuat katalog video Iwara."
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const sig = `${sort}|${rating}|${debouncedQuery}|${activeTag}`;
    if (prevSigRef.current !== sig) {
      prevSigRef.current = sig;
      resetScrollFor("iwara");
      setPage(1);
      fetchData(1, sort, rating, debouncedQuery, activeTag);
      return;
    }
    fetchData(page, sort, rating, debouncedQuery, activeTag);
  }, [page, sort, rating, debouncedQuery, activeTag, fetchData, setPage]);

  const handleTagClick = (tag) => {
    resetScrollFor("iwara");
    setSearchQuery("");
    setActiveTag((prev) => (prev === tag ? "" : tag));
    setPage(1);
  };

  const handleReset = () => {
    resetScrollFor("iwara");
    setActiveTag("");
    setSearchQuery("");
    setRating("all");
    setSort("trending");
    setPage(1);
  };

  const handlePageChange = (nextPage) => {
    if (nextPage < 1 || nextPage === page || loading) return;
    resetScrollFor("iwara");
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const subtitle = debouncedQuery
    ? `Hasil pencarian untuk "${debouncedQuery}"`
    : activeTag
      ? `Tag aktif: #${activeTag}`
      : "Katalog video 3D MMD, animasi, dan kreator langsung dari iwara.tv.";

  return (
    <div className="min-h-screen text-white pb-24 pt-5 md:pt-7 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <CatalogHeader
          badge="Iwara.tv Video Feed"
          icon={Sparkles}
          title="Iwara Video"
          subtitle={subtitle}
          searchSlot={
            <SearchBar
              value={searchQuery}
              onChange={(val) => {
                setSearchQuery(val);
                if (val && activeTag) setActiveTag("");
              }}
              placeholder="Cari video, judul, karakter, atau kreator di Iwara..."
            />
          }
        >
          <div className="space-y-3">
            {/* Sort + Rating Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
                {SORT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = sort === opt.id && !debouncedQuery;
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

              <div className="flex items-center gap-1.5">
                {!debouncedQuery &&
                  RATING_OPTIONS.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRating(r.id)}
                      className={`chip ${rating === r.id ? "chip-active" : ""}`}
                    >
                      <span>{r.label}</span>
                    </button>
                  ))}

                {(activeTag || searchQuery || sort !== "trending" || rating !== "all") && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="chip border-rose-500/30 text-rose-400"
                  >
                    <X size={12} />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>

            {/* Quick Tags */}
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 inline-flex items-center gap-1 mr-1 shrink-0">
                <Tag size={12} className="text-accent-soft" /> Tag:
              </span>
              {QUICK_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleTagClick(tag)}
                  className={`chip ${activeTag === tag ? "chip-active" : ""}`}
                >
                  #{tag}
                </button>
              ))}
            </div>
          </div>
        </CatalogHeader>

        {loading ? (
          <MediaSkeletonGrid variant="video" count={12} />
        ) : error ? (
          <div className="py-16 text-center media-card rounded-3xl p-8 max-w-md mx-auto space-y-3">
            <AlertTriangle size={36} className="text-rose-400 mx-auto" />
            <h3 className="font-bold text-white">Gagal Memuat Iwara</h3>
            <p className="text-xs text-gray-400">{error}</p>
            <button
              type="button"
              onClick={() => fetchData(page, sort, rating, debouncedQuery, activeTag, true)}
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
              Coba ubah kata kunci pencarian atau pilih filter tag lainnya.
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
                  to={`/iwara/${encodeURIComponent(v.id)}`}
                  image={v.thumbnail}
                  title={v.title}
                  badge={v.rating === "ecchi" ? "R-18" : v.tags?.[0] || "Iwara"}
                  duration={v.duration}
                  views={v.views ? formatCount(v.views) : undefined}
                  score={v.likes ? formatCount(v.likes) : undefined}
                  metaLeft={v.author || "Iwara"}
                  metaRight={v.date || "Iwara"}
                  favItem={{
                    id: `iwara-${v.id}`,
                    link: `/iwara/${encodeURIComponent(v.id)}`,
                    title: v.title,
                    cover_url: v.thumbnail,
                    type: "3D Video",
                    source: "Iwara",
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
