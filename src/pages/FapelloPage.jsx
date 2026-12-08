import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  X,
  Camera,
  TrendingUp,
  Star,
  Zap,
} from "lucide-react";
import { getFapelloList } from "../services/fapelloService";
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
  { key: "trending", label: "Trending", icon: TrendingUp },
  { key: "new", label: "Terbaru", icon: Zap },
  { key: "top", label: "Top Disukai", icon: Star },
];

export default function FapelloPage() {
  const navigate = useNavigate();
  const [search, setSearch] = usePersistentState("fapello_search", "");
  const [searchInput, setSearchInput] = useState(search);
  const [sort, setSort] = usePersistentState("fapello_sort", "trending");
  const [page, setPage] = usePersistentState("fapello_page", 1);

  const cacheKey = `fapello:${page}:${sort}:${search}`;
  const cached = getCachedFeed(cacheKey);
  const [items, setItems] = useState(cached || []);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState(null);

  useScrollRestoration("fapello", !loading);

  const fetchData = useCallback(
    async (force = false) => {
      const key = `fapello:${page}:${sort}:${search}`;
      if (!force) {
        const hit = getCachedFeed(key);
        if (hit) {
          setItems(hit);
          setLoading(false);
          return;
        }
      }
      setLoading(true);
      setError(null);
      try {
        const data = await getFapelloList(page, search, sort);
        const list = data || [];
        setItems(list);
        setCachedFeed(key, list);
      } catch (e) {
        setError("Gagal memuat konten Fapello. " + (e.response?.data?.error || e.message));
      } finally {
        setLoading(false);
      }
    },
    [page, search, sort]
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSearch = (e) => {
    e.preventDefault();
    resetScrollFor("fapello");
    setSearch(searchInput.trim());
    setPage(1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handlePageChange = (nextPage) => {
    if (nextPage < 1 || nextPage === page || loading) return;
    resetScrollFor("fapello");
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen text-white pb-24 pt-5 md:pt-7 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <CatalogHeader
          badge="Fapello Photo Masonry"
          icon={Camera}
          title="Fapello Models"
          subtitle={
            search
              ? `Hasil pencarian untuk "${search}"`
              : "Koleksi model & kreator populer dalam tata letak masonry yang bersih."
          }
          searchSlot={
            <form onSubmit={handleSearch} className="relative">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
              />
              <input
                type="text"
                placeholder="Cari nama model..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="glass-input w-full py-2.5 pl-10 pr-9 text-xs sm:text-sm text-white placeholder-gray-500"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    resetScrollFor("fapello");
                    setSearchInput("");
                    setSearch("");
                    setPage(1);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white cursor-pointer"
                >
                  <X size={15} />
                </button>
              )}
            </form>
          }
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {SORT_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    resetScrollFor("fapello");
                    setSort(opt.key);
                    setPage(1);
                  }}
                  className={`chip ${sort === opt.key ? "chip-active" : ""}`}
                >
                  <Icon size={13} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
            {search && (
              <button
                type="button"
                onClick={() => {
                  resetScrollFor("fapello");
                  setSearch("");
                  setSearchInput("");
                  setPage(1);
                }}
                className="chip border-rose-500/30 text-rose-400"
              >
                <X size={12} />
                <span>Reset</span>
              </button>
            )}
          </div>
        </CatalogHeader>

        {loading ? (
          <MediaSkeletonGrid variant="masonry" count={12} />
        ) : error ? (
          <div className="media-card p-8 text-center rounded-3xl max-w-md mx-auto my-10 space-y-3">
            <p className="text-rose-400 text-sm">{error}</p>
            <button type="button" onClick={() => fetchData(true)} className="btn-primary text-xs">
              Coba Lagi
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="media-card p-10 text-center rounded-3xl text-gray-400 text-sm max-w-md mx-auto my-10">
            <Camera size={38} className="mx-auto text-gray-500 mb-3" />
            <p className="text-white font-bold">Model Tidak Ditemukan</p>
          </div>
        ) : (
          <>
            <div className="masonry-grid">
              {items.map((item, i) => (
                <MediaCard
                  key={item.id || item.slug || i}
                  variant="photo"
                  masonry={true}
                  onClick={() => navigate(`/fapello/${encodeURIComponent(item.slug)}`)}
                  image={item.cover_url}
                  title={item.name || item.slug}
                  badge="Model"
                  metaLeft="Fapello"
                  metaRight={item.followers ? `${item.followers}` : undefined}
                  favItem={{
                    id: `fapello_${item.slug}`,
                    title: item.name || item.slug,
                    cover_url: item.cover_url,
                    link: `/fapello/${encodeURIComponent(item.slug)}`,
                    type: "Creator / Model",
                    source: "Fapello",
                  }}
                />
              ))}
            </div>

            <CatalogPagination
              page={page}
              hasMore={items.length > 0}
              loading={loading}
              onPageChange={handlePageChange}
            />
          </>
        )}
      </div>
    </div>
  );
}
