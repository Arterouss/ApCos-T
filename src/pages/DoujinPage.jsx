import React, { useEffect, useState, useRef, useCallback } from "react";
import { getDoujinList } from "../services/doujinService";
import {
  Book,
  Search,
  X,
  ChevronDown,
  ChevronUp,
  Tag,
  AlertTriangle,
} from "lucide-react";
import MediaCard from "../components/ui/MediaCard";
import {
  CatalogHeader,
  MediaSkeletonGrid,
  CatalogPagination,
} from "../components/ui/CatalogKit";
import { filterBlockedItems, filterBlockedTags } from "../utils/contentFilter";
import {
  usePersistentState,
  useScrollRestoration,
  getCachedFeed,
  setCachedFeed,
  resetScrollFor,
} from "../hooks/usePersistentState";

const ALL_TAGS = filterBlockedTags([
  { label: "NTR", value: "ntr" },
  { label: "Gyaru", value: "gyaru" },
  { label: "Milf", value: "milf" },
  { label: "School", value: "school" },
  { label: "Nun", value: "nun" },
  { label: "Fantasy", value: "fantasy" },
  { label: "Romance", value: "romance" },
  { label: "Comedy", value: "comedy" },
  { label: "Action", value: "action" },
  { label: "Isekai", value: "isekai" },
  { label: "Harem", value: "harem" },
  { label: "Ecchi", value: "ecchi" },
  { label: "Incest", value: "incest" },
  { label: "Tentacles", value: "tentacles" },
  { label: "Ahegao", value: "ahegao" },
  { label: "Yuri", value: "yuri" },
  { label: "Drama", value: "drama" },
  { label: "Slice of Life", value: "slice-of-life" },
  { label: "Adventure", value: "adventure" },
  { label: "Anal", value: "anal" },
  { label: "Nurse", value: "nurse" },
  { label: "Police", value: "police" },
  { label: "Magic", value: "magic" },
  { label: "Mecha", value: "mecha" },
  { label: "Kemonomimi", value: "kemonomimi" },
  { label: "Monster Girl", value: "monster-girl" },
  { label: "Somnophilia", value: "somnophilia" },
  { label: "BDSM", value: "bdsm" },
]);

const TYPE_TABS = [
  { label: "Trending", value: "" },
  { label: "Semua", value: "all" },
  { label: "Manga", value: "doujin" },
  { label: "Manhwa", value: "manhwa" },
];

const INITIAL_SHOW = 14;

export default function DoujinPage() {
  const [page, setPage] = usePersistentState("doujin_page", 1);
  const [searchQuery, setSearchQuery] = usePersistentState("doujin_search", "");
  const [debouncedQuery, setDebouncedQuery] = usePersistentState("doujin_debounced", "");
  const [tagSearch, setTagSearch] = useState("");
  const [activeType, setActiveType] = usePersistentState("doujin_type", "");
  const [activeGenre, setActiveGenre] = usePersistentState("doujin_genre", "");
  const [showAllTags, setShowAllTags] = useState(false);
  const [showTagBox, setShowTagBox] = useState(false);
  const [error, setError] = useState(null);

  const cacheKey = `doujin:${page}:${activeType}:${activeGenre}:${debouncedQuery}`;
  const cached = getCachedFeed(cacheKey);
  const [data, setData] = useState(cached || []);
  const [loading, setLoading] = useState(!cached);
  const prevFiltersRef = useRef(`${activeType}|${activeGenre}|${debouncedQuery}`);

  useScrollRestoration("doujin", !loading);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), 500);
    return () => clearTimeout(timer);
  }, [searchQuery, setDebouncedQuery]);

  const filteredTags = tagSearch.trim()
    ? ALL_TAGS.filter(
        (t) =>
          t.label.toLowerCase().includes(tagSearch.toLowerCase()) ||
          t.value.toLowerCase().includes(tagSearch.toLowerCase())
      )
    : showAllTags
      ? ALL_TAGS
      : ALL_TAGS.slice(0, INITIAL_SHOW);

  const fetchData = useCallback(async (pageNum, typeVal, genreVal, queryVal, force = false) => {
    const key = `doujin:${pageNum}:${typeVal}:${genreVal}:${queryVal}`;
    if (!force) {
      const hit = getCachedFeed(key);
      if (hit) {
        setData(hit);
        setLoading(false);
        return;
      }
    }
    setLoading(true);
    setError(null);
    try {
      const results = await getDoujinList(pageNum, typeVal, genreVal, queryVal);
      const list = Array.isArray(results) ? results : results?.data || [];
      const clean = filterBlockedItems(list);
      setData(clean);
      setCachedFeed(key, clean);
    } catch (err) {
      console.error("Failed to load Doujin data", err);
      setError("Gagal menghubungkan ke server Doujin Desu.");
      setData([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const currentFilterSig = `${activeType}|${activeGenre}|${debouncedQuery}`;
    if (prevFiltersRef.current !== currentFilterSig) {
      prevFiltersRef.current = currentFilterSig;
      resetScrollFor("doujin");
      setPage(1);
      fetchData(1, activeType, activeGenre, debouncedQuery);
      return;
    }
    fetchData(page, activeType, activeGenre, debouncedQuery);
  }, [page, debouncedQuery, activeType, activeGenre, fetchData, setPage]);

  const handleTagClick = (tagValue) => {
    setActiveGenre((prev) => (prev === tagValue ? "" : tagValue));
    setTagSearch("");
  };

  const handleClearFilter = () => {
    setActiveType("");
    setActiveGenre("");
    setSearchQuery("");
    setTagSearch("");
  };

  const handlePageChange = (nextPage) => {
    if (nextPage < 1 || nextPage === page || loading) return;
    resetScrollFor("doujin");
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const getSubtitle = () => {
    if (debouncedQuery) return `Pencarian: "${debouncedQuery}"`;
    if (activeGenre) {
      const tag = ALL_TAGS.find((t) => t.value === activeGenre);
      return `Genre: ${tag ? tag.label : activeGenre}`;
    }
    if (activeType === "doujin") return "Koleksi Doujinshi & Manga Jepang Terlengkap";
    if (activeType === "manhwa") return "Koleksi Manhwa Full Color Sub Indo";
    return "Jelajahi Doujinshi, Manga & Manhwa Sub Indo dalam kartu portrait rapi.";
  };

  return (
    <div className="min-h-screen text-white pb-24 pt-5 md:pt-7 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <CatalogHeader
          badge="Manga & Manhwa Reader"
          icon={Book}
          title="Doujin Desu"
          subtitle={getSubtitle()}
          searchSlot={
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
              />
              <input
                type="text"
                placeholder="Cari judul komik atau manga..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="glass-input w-full py-2.5 pl-10 pr-9 text-xs sm:text-sm text-white placeholder-gray-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white cursor-pointer"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
              {TYPE_TABS.map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => setActiveType(t.value)}
                  className={`chip ${activeType === t.value ? "chip-active" : ""}`}
                >
                  {t.label}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setShowTagBox((v) => !v)}
                className={`chip ${showTagBox || activeGenre ? "chip-active" : ""}`}
              >
                <Tag size={13} />
                <span>
                  {activeGenre
                    ? ALL_TAGS.find((t) => t.value === activeGenre)?.label || activeGenre
                    : "Filter Genre"}
                </span>
              </button>
            </div>

            {(activeType || activeGenre || searchQuery) && (
              <button
                type="button"
                onClick={handleClearFilter}
                className="chip border-rose-500/30 text-rose-400"
              >
                <X size={12} />
                <span>Reset Filter</span>
              </button>
            )}
          </div>

          {showTagBox && (
            <div className="mt-4 pt-3 border-t border-white/[0.06] space-y-3">
              <div className="relative max-w-xs">
                <Search
                  size={13}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
                />
                <input
                  type="text"
                  placeholder="Cari genre cepat..."
                  value={tagSearch}
                  onChange={(e) => setTagSearch(e.target.value)}
                  className="glass-input w-full py-1.5 pl-8 pr-7 text-xs text-white placeholder-gray-500"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {filteredTags.map((tag) => (
                  <button
                    key={tag.value}
                    type="button"
                    onClick={() => handleTagClick(tag.value)}
                    className={`chip ${activeGenre === tag.value ? "chip-active" : ""}`}
                  >
                    {tag.label}
                  </button>
                ))}
              </div>

              {!tagSearch && ALL_TAGS.length > INITIAL_SHOW && (
                <button
                  type="button"
                  onClick={() => setShowAllTags((s) => !s)}
                  className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-accent-soft font-semibold cursor-pointer"
                >
                  {showAllTags ? (
                    <>
                      <ChevronUp size={13} /> Sembunyikan sebagian
                    </>
                  ) : (
                    <>
                      <ChevronDown size={13} /> Tampilkan semua ({ALL_TAGS.length}) genre
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </CatalogHeader>

        {loading ? (
          <MediaSkeletonGrid variant="manga" count={12} />
        ) : error ? (
          <div className="py-16 text-center media-card rounded-3xl p-8 max-w-md mx-auto space-y-3">
            <AlertTriangle size={36} className="text-rose-400 mx-auto" />
            <p className="text-rose-400 text-sm">{error}</p>
            <button
              type="button"
              onClick={() => fetchData(page, activeType, activeGenre, debouncedQuery, true)}
              className="btn-primary text-xs"
            >
              Coba Lagi
            </button>
          </div>
        ) : data.length === 0 ? (
          <div className="py-20 text-center media-card rounded-3xl p-8 max-w-md mx-auto">
            <Book size={36} className="text-gray-500 mx-auto mb-3" />
            <p className="text-sm font-bold text-white">Komik Tidak Ditemukan</p>
            <p className="text-xs text-gray-400 mt-1">Coba kata kunci atau genre lainnya.</p>
          </div>
        ) : (
          <>
            <div className="manga-grid">
              {data.map((item, idx) => (
                <MediaCard
                  key={`${item.id || item.slug}-${idx}`}
                  variant="manga"
                  to={`/doujin/${item.slug}`}
                  image={item.cover_url || item.thumbnail}
                  title={item.title}
                  badge={item.type || "Manga"}
                  score={item.score}
                  metaLeft={item.status || "Doujin Desu"}
                  metaRight={item.latest_chapter}
                  favItem={{
                    id: item.slug || item.id,
                    link: `/doujin/${item.slug}`,
                    title: item.title,
                    cover_url: item.cover_url || item.thumbnail,
                    type: "Doujin",
                    source: "Doujin Desu",
                  }}
                />
              ))}
            </div>

            <CatalogPagination
              page={page}
              hasMore={data.length > 0}
              loading={loading}
              onPageChange={handlePageChange}
            />
          </>
        )}
      </div>
    </div>
  );
}
