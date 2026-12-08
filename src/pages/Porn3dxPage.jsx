import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  X,
  Film,
  Wrench,
  RefreshCw,
  AlertTriangle,
  Box,
  LayoutGrid,
  Columns3,
} from "lucide-react";
import { getPorn3dxList } from "../services/porn3dxService";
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

const TAGS = filterBlockedTags([
  "3d porn", "blender", "anime", "big tits", "ass", "hentai", "game porn",
  "overwatch", "futanari", "sfm", "mmd", "fortnite", "naruto", "ahegao",
  "lesbian", "creampie", "cumshot", "facial", "milf", "teen",
]);

export default function Porn3dxPage() {
  const navigate = useNavigate();
  const [search, setSearch] = usePersistentState("porn3dx_search", "");
  const [searchInput, setSearchInput] = useState(search);
  const [activeTag, setActiveTag] = usePersistentState("porn3dx_tag", "");
  const [page, setPage] = usePersistentState("porn3dx_page", 1);
  const [viewMode, setViewMode] = usePersistentState("porn3dx_view", "landscape");

  const p3Key = `porn3dx:${page}:${search}:${activeTag}`;
  const p3Cached = getCachedFeed(p3Key);

  const [items, setItems] = useState(p3Cached || []);
  const [loading, setLoading] = useState(!p3Cached);
  const [error, setError] = useState(null);
  const [isMaintenance, setIsMaintenance] = useState(false);

  useScrollRestoration("porn3dx", !loading);

  const fetchData = useCallback(
    async (force = false) => {
      const key = `porn3dx:${page}:${search}:${activeTag}`;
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
      setIsMaintenance(false);
      try {
        const data = await getPorn3dxList(page, search, activeTag);
        const clean = filterBlockedItems(Array.isArray(data) ? data : data?.items || []);
        setItems(clean);
        setCachedFeed(key, clean);
      } catch (e) {
        const isMaint =
          e.response?.data?.isMaintenance ||
          e.response?.status === 503 ||
          e.message?.includes("MAINTENANCE");
        setIsMaintenance(isMaint);
        setError(e.response?.data?.error || e.message || "Gagal memuat konten Porn3dx.");
      } finally {
        setLoading(false);
      }
    },
    [page, search, activeTag]
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSearch = (e) => {
    e.preventDefault();
    resetScrollFor("porn3dx");
    setSearch(searchInput.trim());
    setActiveTag("");
    setPage(1);
  };

  const handleTagClick = (tag) => {
    resetScrollFor("porn3dx");
    if (activeTag === tag) {
      setActiveTag("");
    } else {
      setActiveTag(tag);
      setSearch("");
      setSearchInput("");
    }
    setPage(1);
  };

  const handlePageChange = (nextPage) => {
    if (nextPage < 1 || nextPage === page || loading) return;
    resetScrollFor("porn3dx");
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen text-white pb-24 pt-5 md:pt-7 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <CatalogHeader
          badge="3D & SFM Studio"
          icon={Box}
          title="Porn3dx Studio"
          subtitle="Koleksi video animasi 3D, Blender, dan render SFM kualitas tinggi."
          searchSlot={
            <form onSubmit={handleSearch} className="relative">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
              />
              <input
                type="text"
                placeholder="Cari animasi atau karakter 3D..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="glass-input w-full py-2.5 pl-10 pr-16 text-xs sm:text-sm text-white placeholder-gray-500"
              />
              <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      resetScrollFor("porn3dx");
                      setSearchInput("");
                      setSearch("");
                      setPage(1);
                    }}
                    className="p-1 text-gray-500 hover:text-white cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                )}
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded-lg bg-accent text-[#fff] text-xs font-bold cursor-pointer"
                >
                  Cari
                </button>
              </div>
            </form>
          }
          actionsSlot={
            <div className="inline-flex items-center p-1 rounded-xl bg-surface-200 border border-white/[0.07] self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setViewMode("landscape")}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === "landscape" ? "bg-accent/20 text-accent-soft" : "text-gray-400 hover:text-white"
                }`}
                title="Tampilan Kartu Landscape"
              >
                <LayoutGrid size={13} />
                <span>Landscape</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("masonry")}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === "masonry" ? "bg-accent/20 text-accent-soft" : "text-gray-400 hover:text-white"
                }`}
                title="Tampilan Masonry Fleksibel"
              >
                <Columns3 size={13} />
                <span>Masonry</span>
              </button>
            </div>
          }
        >
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
            {(search || activeTag) && (
              <button
                type="button"
                onClick={() => {
                  resetScrollFor("porn3dx");
                  setSearch("");
                  setSearchInput("");
                  setActiveTag("");
                  setPage(1);
                }}
                className="chip border-rose-500/30 text-rose-400"
              >
                <X size={12} />
                <span>Reset</span>
              </button>
            )}
            {TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => handleTagClick(tag)}
                className={`chip ${activeTag === tag ? "chip-active" : ""}`}
              >
                {tag}
              </button>
            ))}
          </div>
        </CatalogHeader>

        {loading && (
          <MediaSkeletonGrid
            variant={viewMode === "masonry" ? "masonry" : "video"}
            count={12}
          />
        )}

        {!loading && error && isMaintenance && (
          <div className="max-w-xl mx-auto my-10 media-card rounded-3xl p-7 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/12 border border-amber-500/25 text-amber-400 mx-auto flex items-center justify-center">
              <Wrench size={26} />
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/12 border border-amber-500/30 text-amber-300 text-[11px] font-bold uppercase tracking-wider">
              <AlertTriangle size={12} /> Server Pusat Maintenance
            </div>
            <h2 className="text-xl font-display font-extrabold text-white">
              Porn3dx Sedang Dalam Pemeliharaan
            </h2>
            <p className="text-gray-400 text-xs sm:text-sm leading-relaxed">
              Sumber resmi porn3dx.com sedang pemeliharaan server. Konten akan otomatis tampil kembali setelah server aktif.
            </p>
            <button type="button" onClick={() => fetchData(true)} className="btn-primary text-xs">
              <RefreshCw size={14} />
              <span>Cek Ulang Server</span>
            </button>
          </div>
        )}

        {!loading && error && !isMaintenance && (
          <div className="py-16 text-center media-card rounded-3xl p-8 max-w-md mx-auto space-y-3">
            <AlertTriangle size={36} className="text-rose-400 mx-auto" />
            <p className="text-rose-400 text-sm">{error}</p>
            <button type="button" onClick={() => fetchData(true)} className="btn-primary text-xs">
              Coba Lagi
            </button>
          </div>
        )}

        {!loading && !error && (
          <>
            {items.length === 0 ? (
              <div className="py-20 text-center media-card rounded-3xl p-8 max-w-md mx-auto">
                <Film size={36} className="text-gray-500 mx-auto mb-3" />
                <p className="text-sm font-bold text-white">Tidak Ada Konten</p>
                <p className="text-xs text-gray-400 mt-1">Coba kata kunci atau tag 3D lainnya.</p>
              </div>
            ) : (
              <div className={viewMode === "masonry" ? "masonry-grid" : "video-grid"}>
                {items.map((item, i) => {
                  const isVid = item.type === "video";
                  return (
                    <MediaCard
                      key={item.id || item.slug || i}
                      variant={viewMode === "masonry" ? "photo" : "video"}
                      masonry={viewMode === "masonry"}
                      isVideoBadge={isVid}
                      onClick={() => navigate(`/porn3dx/${encodeURIComponent(item.slug)}`)}
                      image={item.cover_url}
                      title={item.title}
                      badge={isVid ? "3D Video" : "3D Render"}
                      duration={item.duration}
                      views={item.views}
                      metaLeft="Porn3dx"
                      metaRight={isVid ? "Video" : "Artwork"}
                      favItem={{
                        id: item.slug || item.id,
                        link: `/porn3dx/${encodeURIComponent(item.slug || "")}`,
                        title: item.title,
                        cover_url: item.cover_url,
                        type: "3D Porn",
                        source: "Porn3dx",
                      }}
                    />
                  );
                })}
              </div>
            )}

            {items.length > 0 && (
              <CatalogPagination
                page={page}
                hasMore={items.length > 0}
                loading={loading}
                onPageChange={handlePageChange}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
