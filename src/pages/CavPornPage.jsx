import React, { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  getCavPornLatest,
  getCavPornSearch,
  getCavPornCategories,
  getCavPornTags,
  getCavPornCategoryVideos,
} from "../services/cavpornService";
import { Video, Tag, Filter, X, Film } from "lucide-react";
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

export default function CavPornPage() {
  const [page, setPage] = usePersistentState("cavporn_page", 1);
  const [searchQuery, setSearchQuery] = usePersistentState("cavporn_search", "");
  const [debouncedQuery, setDebouncedQuery] = usePersistentState("cavporn_debounced", "");
  const [categories, setCategories] = useState([]);
  const [tags, setTags] = useState([]);
  const [activeCategory, setActiveCategory] = usePersistentState("cavporn_category", null);
  const [showCategories, setShowCategories] = useState(false);
  const [showTags, setShowTags] = useState(false);

  const cacheKey = `cavporn:${page}:${debouncedQuery}:${activeCategory?.hash || ""}`;
  const cached = getCachedFeed(cacheKey);
  const [data, setData] = useState(cached || []);
  const [loading, setLoading] = useState(!cached);
  const prevQueryRef = useRef(debouncedQuery);

  useScrollRestoration("cavporn", !loading);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery, setDebouncedQuery]);

  useEffect(() => {
    const loadMeta = async () => {
      const [cats, tgs] = await Promise.all([getCavPornCategories(), getCavPornTags()]);
      setCategories(filterBlockedTags(Array.isArray(cats) ? cats : []));
      setTags(filterBlockedTags(Array.isArray(tgs) ? tgs : []));
    };
    loadMeta();
  }, []);

  useEffect(() => {
    if (prevQueryRef.current !== debouncedQuery) {
      prevQueryRef.current = debouncedQuery;
      resetScrollFor("cavporn");
      setPage(1);
    }
  }, [debouncedQuery, setPage]);

  useEffect(() => {
    const fetchData = async () => {
      const key = `cavporn:${page}:${debouncedQuery}:${activeCategory?.hash || ""}`;
      const hit = getCachedFeed(key);
      if (hit) {
        setData(hit);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        let results;
        if (debouncedQuery) {
          results = await getCavPornSearch(debouncedQuery, page);
        } else if (activeCategory) {
          results = await getCavPornCategoryVideos(activeCategory.hash, page);
        } else {
          results = await getCavPornLatest(page);
        }
        const clean = filterBlockedItems(Array.isArray(results) ? results : []);
        setData(clean);
        setCachedFeed(key, clean);
      } catch (error) {
        console.error("Failed to load CavPorn data", error);
        setData([]);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [page, debouncedQuery, activeCategory]);

  const handleCategoryClick = (cat) => {
    resetScrollFor("cavporn");
    setSearchQuery("");
    setPage(1);
    setActiveCategory(cat);
    setShowCategories(false);
  };

  const handleClearFilter = () => {
    resetScrollFor("cavporn");
    setActiveCategory(null);
    setSearchQuery("");
    setPage(1);
  };

  const handlePageChange = (nextPage) => {
    if (nextPage < 1 || nextPage === page || loading) return;
    resetScrollFor("cavporn");
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const subtitle = debouncedQuery
    ? `Hasil pencarian untuk "${debouncedQuery}"`
    : activeCategory
      ? `Kategori: ${activeCategory.name}`
      : "Streaming video HD langsung melalui pemutar HLS bawaan.";

  return (
    <div className="min-h-screen text-white pb-24 pt-5 md:pt-7 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <CatalogHeader
          badge="CavPorn Direct HLS"
          icon={Video}
          title="CavPorn Cinema"
          subtitle={subtitle}
          searchSlot={
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Cari video atau model..."
            />
          }
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowCategories((v) => !v);
                setShowTags(false);
              }}
              className={`chip ${showCategories || activeCategory ? "chip-active" : ""}`}
            >
              <Filter size={13} />
              <span>{activeCategory ? activeCategory.name : "Pilih Kategori"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowTags((v) => !v);
                setShowCategories(false);
              }}
              className={`chip ${showTags ? "chip-active" : ""}`}
            >
              <Tag size={13} />
              <span>Tag Populer</span>
            </button>

            {(activeCategory || searchQuery) && (
              <button
                type="button"
                onClick={handleClearFilter}
                className="chip border-rose-500/30 text-rose-400"
              >
                <X size={13} />
                <span>Hapus Filter</span>
              </button>
            )}
          </div>

          <AnimatePresence>
            {showCategories && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-4 pt-3 border-t border-white/[0.06] grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                  {categories.map((cat) => {
                    const active = activeCategory?.hash === cat.hash;
                    return (
                      <button
                        key={cat.id || cat.hash}
                        type="button"
                        onClick={() => handleCategoryClick(cat)}
                        className={`px-3 py-2 rounded-xl text-left text-xs font-semibold truncate border transition-all cursor-pointer ${
                          active
                            ? "bg-accent/15 border-accent/40 text-accent-soft"
                            : "bg-white/[0.03] border-white/[0.06] text-gray-300 hover:text-white hover:bg-white/[0.06]"
                        }`}
                      >
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {showTags && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-4 pt-3 border-t border-white/[0.06] flex flex-wrap gap-1.5">
                  {tags.map((tag) => (
                    <button
                      key={tag.hash}
                      type="button"
                      onClick={() => {
                        setSearchQuery(tag.name);
                        setShowTags(false);
                      }}
                      className="chip"
                    >
                      {tag.name}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </CatalogHeader>

        {loading ? (
          <MediaSkeletonGrid variant="video" count={12} />
        ) : data.length === 0 ? (
          <div className="py-20 text-center media-card rounded-3xl p-8 max-w-md mx-auto space-y-3">
            <Film size={36} className="text-gray-500 mx-auto" />
            <h3 className="text-base font-bold text-white">Video Tidak Ditemukan</h3>
            <p className="text-xs text-gray-400">Coba gunakan kata kunci atau kategori lain.</p>
          </div>
        ) : (
          <>
            <div className="video-grid">
              {data.map((item) => (
                <MediaCard
                  key={item.id}
                  variant="video"
                  to={`/cavporn/${item.id}/${item.slug}`}
                  image={item.thumbnail}
                  title={item.title}
                  badge="HLS HD"
                  duration={item.duration}
                  views={item.views}
                  score={item.rating}
                  metaLeft="CavPorn"
                  favItem={{
                    id: item.id,
                    link: `/cavporn/${item.id}/${item.slug || ""}`,
                    title: item.title,
                    cover_url: item.thumbnail || null,
                    type: "JAV",
                    source: "CavPorn",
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
