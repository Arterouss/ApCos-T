import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  X,
  FolderArchive,
  ExternalLink,
  ArrowUpDown,
} from "lucide-react";
import { getBalbumsAlbums } from "../services/balbumsService";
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

const SORTS = [
  { key: "latest", label: "Terbaru" },
  { key: "files", label: "Terbanyak Berkas" },
  { key: "oldest", label: "Terlama" },
];

const MODES = [
  { key: "broad", label: "Broad" },
  { key: "strict", label: "Strict" },
  { key: "fuzzy", label: "Fuzzy" },
];

export default function BalbumsPage() {
  const navigate = useNavigate();

  const [search, setSearch] = usePersistentState("balbums_search", "");
  const [searchInput, setSearchInput] = useState(search);
  const [sort, setSort] = usePersistentState("balbums_sort", "latest");
  const [mode, setMode] = usePersistentState("balbums_mode", "broad");
  const [page, setPage] = usePersistentState("balbums_page", 1);

  const cacheKey = `balbums:${page}:${sort}:${mode}:${search}`;
  const cached = getCachedFeed(cacheKey);

  const [albums, setAlbums] = useState(cached?.albums || []);
  const [totalPages, setTotalPages] = useState(cached?.totalPages || 1);
  const [hasMore, setHasMore] = useState(cached?.hasMore || false);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState(null);

  useScrollRestoration("balbums", !loading);

  const fetchAlbums = useCallback(
    async (force = false) => {
      const key = `balbums:${page}:${sort}:${mode}:${search}`;
      if (!force) {
        const hit = getCachedFeed(key);
        if (hit) {
          setAlbums(hit.albums);
          setTotalPages(hit.totalPages);
          setHasMore(hit.hasMore);
          setLoading(false);
          return;
        }
      }
      setLoading(true);
      setError(null);
      try {
        const res = await getBalbumsAlbums({
          search,
          sort,
          mode,
          page,
          per: 20,
        });
        const dataObj = {
          albums: res.albums || [],
          totalPages: res.totalPages || 1,
          hasMore: res.hasMore || false,
        };
        setAlbums(dataObj.albums);
        setTotalPages(dataObj.totalPages);
        setHasMore(dataObj.hasMore);
        setCachedFeed(key, dataObj);
      } catch (err) {
        setError(err.response?.data?.error || err.message || "Gagal memuat album Bunkr.");
      } finally {
        setLoading(false);
      }
    },
    [search, sort, mode, page]
  );

  useEffect(() => {
    fetchAlbums();
  }, [fetchAlbums]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    resetScrollFor("balbums");
    setSearch(searchInput.trim());
    setPage(1);
  };

  const handleClearSearch = () => {
    resetScrollFor("balbums");
    setSearchInput("");
    setSearch("");
    setPage(1);
  };

  const handlePageChange = (nextPage) => {
    if (nextPage < 1 || nextPage === page || loading) return;
    resetScrollFor("balbums");
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen text-white pb-24 pt-5 md:pt-7 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <CatalogHeader
          badge="Bunkr Albums Masonry"
          icon={FolderArchive}
          title="Bunkr Albums"
          subtitle="Jelajahi ribuan arsip album foto & video berkualitas asli dengan tata letak masonry."
          searchSlot={
            <form onSubmit={handleSearchSubmit} className="relative">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
              />
              <input
                type="text"
                placeholder="Cari album Bunkr..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="glass-input w-full py-2.5 pl-10 pr-16 text-xs sm:text-sm text-white placeholder-gray-500"
              />
              <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                {searchInput && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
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
            <a
              href="https://balbums.st/"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost text-xs py-2 px-3 rounded-xl self-start sm:self-auto"
            >
              <span>balbums.st</span>
              <ExternalLink size={13} />
            </a>
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-gray-500 flex items-center gap-1 text-[11px] mr-1">
                <ArrowUpDown size={12} /> Urutkan:
              </span>
              {SORTS.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => {
                    resetScrollFor("balbums");
                    setSort(s.key);
                    setPage(1);
                  }}
                  className={`chip ${sort === s.key ? "chip-active" : ""}`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-gray-500 text-[11px] mr-1 hidden sm:inline">Mode:</span>
              {MODES.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => {
                    resetScrollFor("balbums");
                    setMode(m.key);
                    setPage(1);
                  }}
                  className={`chip ${mode === m.key ? "chip-active" : ""}`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </CatalogHeader>

        {loading ? (
          <MediaSkeletonGrid variant="masonry" count={12} />
        ) : error ? (
          <div className="media-card p-8 text-center rounded-3xl max-w-md mx-auto space-y-3">
            <p className="text-rose-400 text-sm">{error}</p>
            <button type="button" onClick={() => fetchAlbums(true)} className="btn-primary text-xs">
              Coba Lagi
            </button>
          </div>
        ) : albums.length === 0 ? (
          <div className="media-card p-10 text-center rounded-3xl text-gray-400 text-sm max-w-md mx-auto space-y-3">
            <FolderArchive size={38} className="mx-auto text-gray-500" />
            <p className="text-white font-bold">Album Tidak Ditemukan</p>
            {search && (
              <button type="button" onClick={handleClearSearch} className="btn-ghost text-xs">
                Reset Pencarian
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="masonry-grid">
              {albums.map((album) => (
                <MediaCard
                  key={album.id}
                  variant="photo"
                  masonry={true}
                  onClick={() => navigate(`/balbums/album/${encodeURIComponent(album.id)}`)}
                  image={album.thumbnail}
                  title={album.title}
                  badge={`${album.files_count || 0} Berkas`}
                  metaLeft={`ID: ${album.id}`}
                  metaRight="Bunkr"
                  favItem={{
                    id: `balbum-${album.id}`,
                    link: `/balbums/album/${encodeURIComponent(album.id)}`,
                    title: album.title,
                    cover_url: album.thumbnail || null,
                    type: "Album",
                    source: "Bunkr Albums",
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
