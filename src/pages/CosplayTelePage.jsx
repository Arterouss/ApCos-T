import React, { useEffect, useState, useRef } from "react";
import {
  getCosplayLatest,
  getCosplaySearch,
} from "../services/cosplayService";
import { Camera, Shirt, Loader2, ArrowRight } from "lucide-react";
import SearchBar from "../components/SearchBar";
import MediaCard from "../components/ui/MediaCard";
import {
  CatalogHeader,
  MediaSkeletonGrid,
} from "../components/ui/CatalogKit";
import {
  usePersistentState,
  useScrollRestoration,
  getCachedFeed,
  setCachedFeed,
  resetScrollFor,
} from "../hooks/usePersistentState";

export default function CosplayTelePage() {
  const [page, setPage] = usePersistentState("cosplay_page", 1);
  const [searchQuery, setSearchQuery] = usePersistentState("cosplay_search", "");
  const [debouncedQuery, setDebouncedQuery] = usePersistentState("cosplay_debounced", "");

  const cacheKey = `cosplay:${debouncedQuery}`;
  const cached = getCachedFeed(cacheKey);
  const [data, setData] = useState(cached || []);
  const [loading, setLoading] = useState(!cached);
  const [loadingMore, setLoadingMore] = useState(false);
  const prevQueryRef = useRef(debouncedQuery);

  useScrollRestoration("cosplay", !loading);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery, setDebouncedQuery]);

  const fetchData = async (pageNum, isLoadMore = false, queryVal = debouncedQuery) => {
    const key = `cosplay:${queryVal}`;
    if (!isLoadMore) {
      const hit = getCachedFeed(key);
      if (hit && hit.length > 0) {
        setData(hit);
        setLoading(false);
        return;
      }
      setLoading(true);
    } else {
      setLoadingMore(true);
    }

    try {
      const results = queryVal
        ? await getCosplaySearch(queryVal, pageNum)
        : await getCosplayLatest(pageNum);

      const newHits = Array.isArray(results) ? results : [];

      if (isLoadMore) {
        setData((prev) => {
          const existingSlugs = new Set(prev.map((p) => p.slug));
          const uniqueNew = newHits.filter((h) => !existingSlugs.has(h.slug));
          const merged = [...prev, ...uniqueNew];
          setCachedFeed(key, merged);
          return merged;
        });
      } else {
        setData(newHits);
        setCachedFeed(key, newHits);
      }
    } catch (error) {
      console.error("Failed to load cosplay data", error);
      if (!isLoadMore) setData([]);
    } finally {
      if (isLoadMore) setLoadingMore(false);
      else setLoading(false);
    }
  };

  useEffect(() => {
    if (prevQueryRef.current !== debouncedQuery) {
      prevQueryRef.current = debouncedQuery;
      resetScrollFor("cosplay");
      setPage(1);
      fetchData(1, false, debouncedQuery);
      return;
    }
    fetchData(page, false, debouncedQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQuery]);

  const handleLoadMore = () => {
    const nextPage = page + 1;
    setPage(nextPage);
    fetchData(nextPage, true);
  };

  return (
    <div className="min-h-screen text-white pb-24 pt-5 md:pt-7 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <CatalogHeader
          badge="Cosplay Photo Masonry"
          icon={Shirt}
          title="CosplayTele Gallery"
          subtitle={
            debouncedQuery
              ? `Hasil pencarian untuk "${debouncedQuery}"`
              : "Koleksi photo pack & video cosplay HD dalam tata letak masonry yang mengikuti rasio foto asli."
          }
          searchSlot={
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Cari cosplayer, karakter, anime..."
            />
          }
        />

        {loading ? (
          <MediaSkeletonGrid variant="masonry" count={12} />
        ) : data.length > 0 ? (
          <div className="masonry-grid">
            {data.map((item, index) => (
              <MediaCard
                key={item.slug || index}
                variant="photo"
                masonry={true}
                to={`/cosplay/${item.slug}`}
                image={item.thumbnail}
                title={item.title}
                badge="Cosplay Set"
                metaLeft="CosplayTele"
                metaRight="Galeri HD"
                favItem={{
                  id: item.slug,
                  link: `/cosplay/${item.slug}`,
                  title: item.title,
                  cover_url: item.thumbnail,
                  type: "Cosplay",
                  source: "Cosplay Tele",
                }}
              />
            ))}
          </div>
        ) : (
          <div className="media-card rounded-3xl p-10 text-center max-w-md mx-auto my-10">
            <Camera size={40} className="mx-auto text-gray-500 mb-3" />
            <h3 className="text-base font-bold text-white mb-1">Tidak Ditemukan</h3>
            <p className="text-gray-400 text-xs">
              Tidak ada set cosplay yang cocok dengan kata kunci tersebut.
            </p>
          </div>
        )}

        {!loading && data.length > 0 && (
          <div className="mt-10 text-center">
            <button
              type="button"
              onClick={handleLoadMore}
              disabled={loadingMore}
              className="btn-primary px-7 py-3 rounded-full text-xs sm:text-sm disabled:opacity-50"
            >
              {loadingMore ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Memuat Set Berikutnya...</span>
                </>
              ) : (
                <>
                  <span>Muat Lebih Banyak Cosplay</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
