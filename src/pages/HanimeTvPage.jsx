import React, { useEffect, useState, useCallback, useRef } from "react";
import { getHanimeTrending, getHanimeSearch } from "../services/hanimeTvService";
import { Tv, Tag, Film } from "lucide-react";
import SearchBar from "../components/SearchBar";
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

const POPULAR_TAGS = filterBlockedTags([
  "Uncensored", "Creampie", "MILF", "Schoolgirl", "Maid", "Incest",
  "Anal", "Big Tits", "Cosplay", "Threesome", "Ahegao", "NTR",
  "Tentacles", "Lesbian", "Blowjob", "Masturbation", "Amateur", "Mature",
]);

export default function HanimeTvPage() {
  const [page, setPage] = usePersistentState("hanimetv_page", 0);
  const [searchQuery, setSearchQuery] = usePersistentState("hanimetv_search", "");
  const [debouncedQuery, setDebouncedQuery] = usePersistentState("hanimetv_debounced", "");

  const cacheKey = `hanimetv:${page}:${debouncedQuery}`;
  const cached = getCachedFeed(cacheKey);
  const [data, setData] = useState(cached || []);
  const [loading, setLoading] = useState(!cached);
  const prevQueryRef = useRef(debouncedQuery);

  useScrollRestoration("hanimetv", !loading);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery, setDebouncedQuery]);

  const fetchData = useCallback(async (pageNum, queryVal) => {
    const key = `hanimetv:${pageNum}:${queryVal}`;
    const hit = getCachedFeed(key);
    if (hit) {
      setData(hit);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const results = queryVal
        ? await getHanimeSearch(queryVal, pageNum)
        : await getHanimeTrending(pageNum, "month");

      let newHits = [];
      if (results && results.hentai_videos) newHits = results.hentai_videos;
      else if (results && results.videos) newHits = results.videos;
      else if (Array.isArray(results)) newHits = results;

      const clean = filterBlockedItems(newHits);
      setData(clean);
      setCachedFeed(key, clean);
    } catch (error) {
      console.error("Failed to load Jav.Guru data", error);
      setData([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (prevQueryRef.current !== debouncedQuery) {
      prevQueryRef.current = debouncedQuery;
      resetScrollFor("hanimetv");
      setPage(0);
      fetchData(0, debouncedQuery);
      return;
    }
    fetchData(page, debouncedQuery);
  }, [debouncedQuery, page, fetchData, setPage]);

  const handlePageChange = (newPage) => {
    if (newPage < 0 || newPage === page || loading) return;
    resetScrollFor("hanimetv");
    setPage(newPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen text-white pb-24 pt-5 md:pt-7 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <CatalogHeader
          badge="Jav.Guru Stream"
          icon={Tv}
          title="Jav.Guru Cinema"
          subtitle={
            debouncedQuery
              ? `Hasil pencarian untuk "${debouncedQuery}"`
              : "Katalog video JAV pilihan kualitas HD dalam kartu landscape penuh tanpa terpotong."
          }
          searchSlot={
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Cari aktris, kode, atau tag..."
            />
          }
        >
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 inline-flex items-center gap-1 mr-1 shrink-0">
              <Tag size={12} className="text-accent-soft" /> Tag:
            </span>
            {POPULAR_TAGS.map((tag) => {
              const isSelected = searchQuery.toLowerCase() === tag.toLowerCase();
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    resetScrollFor("hanimetv");
                    setSearchQuery(isSelected ? "" : tag);
                    setPage(0);
                  }}
                  className={`chip ${isSelected ? "chip-active" : ""}`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </CatalogHeader>

        {loading ? (
          <MediaSkeletonGrid variant="video" count={12} />
        ) : data.length === 0 ? (
          <div className="py-20 text-center media-card rounded-3xl p-8 max-w-md mx-auto space-y-3">
            <Film size={36} className="text-gray-500 mx-auto" />
            <h3 className="text-base font-bold text-white">Tidak Ada Video</h3>
            <p className="text-gray-400 text-xs">
              Tidak ditemukan video yang sesuai dengan kata kunci atau filter saat ini.
            </p>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="btn-ghost text-xs"
              >
                Reset Pencarian
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="video-grid">
              {data.map((item, idx) => {
                const viewsLabel = item?.views
                  ? `${Number(item.views) ? Number(item.views).toLocaleString() : item.views}`
                  : null;
                const cover = item?.cover_url || item?.poster_url || "";
                const title = item?.name || "Unknown Title";
                const slug = item?.slug || item?.id || "";

                return (
                  <MediaCard
                    key={`${item?.id || idx}-${idx}`}
                    variant="video"
                    to={`/hanimetv/${slug}`}
                    title={title}
                    image={cover}
                    badge="JAV HD"
                    views={viewsLabel}
                    metaLeft="Jav.Guru"
                    metaRight="Multi-Server"
                    proxyReferer="https://jav.guru/"
                    favItem={{
                      id: slug,
                      link: `/hanimetv/${slug}`,
                      title,
                      cover_url: cover,
                      type: "JAV Video",
                      source: "Jav.Guru",
                    }}
                  />
                );
              })}
            </div>

            <CatalogPagination
              page={page}
              zeroIndexed={true}
              hasMore={data.length >= 12}
              loading={loading}
              onPageChange={handlePageChange}
            />
          </>
        )}
      </div>
    </div>
  );
}
