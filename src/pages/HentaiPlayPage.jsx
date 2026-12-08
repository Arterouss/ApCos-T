import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Film,
  AlertCircle,
  Flame,
  X,
  Play,
  Star,
  Sparkles,
  ArrowUpDown,
  Hash,
  CirclePlay,
} from "lucide-react";
import { getHentaiPlayList } from "../services/hentaiPlayService";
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

const MAIN_TABS = [
  { label: "Lagi Rame", value: "trending", icon: Flame, badge: "HOT" },
  { label: "Terbaru", value: "", icon: Sparkles },
  { label: "Tanpa Sensor", value: "uncensored", icon: Star },
  { label: "English Sub", value: "english-subbed", icon: Film },
  { label: "3D Animation", value: "3d", icon: Sparkles },
];

const ALL_TAGS = filterBlockedTags([
  { label: "NTR", value: "ntr" },
  { label: "Gyaru", value: "gyaru" },
  { label: "Milf", value: "milf" },
  { label: "School Girls", value: "school-girls" },
  { label: "Harem", value: "harem" },
  { label: "Ahegao", value: "ahegao" },
  { label: "Yuri", value: "yuri" },
  { label: "Vanilla", value: "vanilla" },
  { label: "Large Breasts", value: "large-breasts" },
  { label: "Housewife", value: "housewife" },
  { label: "Office Ladies", value: "office-ladies" },
  { label: "Tentacles", value: "tentacles" },
  { label: "Fantasy", value: "fantasy" },
  { label: "Romance", value: "romance" },
  { label: "Anal", value: "anal" },
  { label: "Virgins", value: "virgins" },
  { label: "Teacher", value: "teacher" },
  { label: "Maid", value: "maid" },
  { label: "Mind Control", value: "mind-control" },
  { label: "Cosplay", value: "cosplay" },
  { label: "3D Animation", value: "3d" },
  { label: "Uncensored", value: "uncensored" },
]);

export default function HentaiPlayPage() {
  const navigate = useNavigate();

  const [activeCategory, setActiveCategory] = usePersistentState("hp_category", "trending");
  const [activeTag, setActiveTag] = usePersistentState("hp_tag", "");
  const [sortBy, setSortBy] = usePersistentState("hp_sort", "default");
  const [showTagDrawer, setShowTagDrawer] = useState(false);
  const [tagSearchInput, setTagSearchInput] = useState("");
  const [page, setPage] = usePersistentState("hentaiplay_page", 1);
  const [search, setSearch] = usePersistentState("hentaiplay_search", "");
  const [searchInput, setSearchInput] = useState(search);

  const hpKey = `hp:${page}:${search}:${activeTag || activeCategory}`;
  const hpCached = getCachedFeed(hpKey);
  const [videos, setVideos] = useState(hpCached?.videos || []);
  const [loading, setLoading] = useState(!hpCached);
  const [totalPages, setTotalPages] = useState(hpCached?.totalPages || 1);
  const [error, setError] = useState(null);

  useScrollRestoration("hentaiplay", !loading);

  const fetchVideos = useCallback(async (pageNum, searchQuery, cat, tag, force = false) => {
    const key = `hp:${pageNum}:${searchQuery}:${tag || cat || ""}`;
    if (!force) {
      const hit = getCachedFeed(key);
      if (hit) {
        setVideos(hit.videos);
        setTotalPages(hit.totalPages);
        setLoading(false);
        return;
      }
    }
    setLoading(true);
    setError(null);
    try {
      const effectiveCategory = tag || cat || "";
      const data = await getHentaiPlayList(pageNum, searchQuery, effectiveCategory);
      const clean = filterBlockedItems(data.videos || []);
      const tp = data.totalPages || 1;
      setVideos(clean);
      setTotalPages(tp);
      setCachedFeed(key, { videos: clean, totalPages: tp });
    } catch {
      setError("Gagal memuat video HentaiPlay. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchVideos(page, search, activeCategory, activeTag);
  }, [page, search, activeCategory, activeTag, fetchVideos]);

  const handleSearch = (e) => {
    e.preventDefault();
    resetScrollFor("hentaiplay");
    setPage(1);
    setActiveTag("");
    setSearch(searchInput.trim());
  };

  const handleCategoryClick = (catVal) => {
    resetScrollFor("hentaiplay");
    setActiveCategory(catVal);
    setActiveTag("");
    setSearch("");
    setSearchInput("");
    setPage(1);
  };

  const handleTagClick = (tagVal) => {
    resetScrollFor("hentaiplay");
    if (activeTag === tagVal) {
      setActiveTag("");
    } else {
      setActiveTag(tagVal);
      setSearch("");
      setSearchInput("");
    }
    setPage(1);
  };

  const handleReset = () => {
    resetScrollFor("hentaiplay");
    setActiveCategory("trending");
    setActiveTag("");
    setSearch("");
    setSearchInput("");
    setSortBy("default");
    setPage(1);
  };

  const handlePageChange = (nextPage) => {
    if (nextPage < 1 || nextPage > totalPages || nextPage === page || loading) return;
    resetScrollFor("hentaiplay");
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const filteredTags = useMemo(() => {
    if (!tagSearchInput.trim()) return ALL_TAGS;
    const q = tagSearchInput.toLowerCase().trim();
    return ALL_TAGS.filter(
      (t) => t.label.toLowerCase().includes(q) || t.value.toLowerCase().includes(q)
    );
  }, [tagSearchInput]);

  const sortedVideos = useMemo(() => {
    if (!videos || videos.length === 0) return [];
    const list = [...videos];
    if (sortBy === "title_asc") {
      return list.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
    }
    if (sortBy === "title_desc") {
      return list.sort((a, b) => (b.title || "").localeCompare(a.title || ""));
    }
    return list;
  }, [videos, sortBy]);

  const spotlightVideo =
    activeCategory === "trending" && !activeTag && !search && page === 1 && sortedVideos.length > 0
      ? sortedVideos[0]
      : null;
  const gridVideos = spotlightVideo ? sortedVideos.slice(1) : sortedVideos;

  return (
    <div className="min-h-screen text-white pt-5 md:pt-7 px-4 sm:px-6 lg:px-8 pb-24">
      <div className="max-w-7xl mx-auto space-y-6">
        <CatalogHeader
          badge="Anime Video 1080p"
          icon={CirclePlay}
          title="HentaiPlay Cinema"
          subtitle="Koleksi episode anime pilihan dengan kualitas Full HD dan pemutar video cepat."
          searchSlot={
            <form onSubmit={handleSearch} className="relative">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari anime, karakter, judul..."
                className="glass-input w-full py-2.5 pl-10 pr-16 text-xs sm:text-sm text-white placeholder-gray-500"
              />
              <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => setSearchInput("")}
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
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 sm:pb-0">
              {MAIN_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeCategory === tab.value && !activeTag && !search;
                return (
                  <button
                    key={tab.label}
                    type="button"
                    onClick={() => handleCategoryClick(tab.value)}
                    className={`chip ${isActive ? "chip-active" : ""}`}
                  >
                    <Icon size={13} />
                    <span>{tab.label}</span>
                    {tab.badge && (
                      <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-accent/20 text-accent-soft">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setShowTagDrawer((v) => !v)}
                className={`chip ${showTagDrawer || activeTag ? "chip-active" : ""}`}
              >
                <Hash size={13} />
                <span>{activeTag ? `#${activeTag}` : "Tagar"}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <ArrowUpDown size={13} className="text-gray-500" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="glass-input py-1.5 px-3 text-xs text-gray-200 cursor-pointer"
              >
                <option value="default">Terbaru / Default</option>
                <option value="title_asc">Judul (A - Z)</option>
                <option value="title_desc">Judul (Z - A)</option>
              </select>

              {(activeTag || search || activeCategory !== "trending" || sortBy !== "default") && (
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

          {showTagDrawer && (
            <div className="mt-4 pt-3 border-t border-white/[0.06] space-y-2.5">
              <div className="relative max-w-xs">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                <input
                  type="text"
                  placeholder="Filter tagar..."
                  value={tagSearchInput}
                  onChange={(e) => setTagSearchInput(e.target.value)}
                  className="glass-input w-full py-1.5 pl-8 pr-7 text-xs text-white placeholder-gray-500"
                />
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto scrollbar-none">
                {filteredTags.map((t) => {
                  const selected = activeTag.toLowerCase() === t.value.toLowerCase();
                  return (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => handleTagClick(t.value)}
                      className={`chip ${selected ? "chip-active" : ""}`}
                    >
                      #{t.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </CatalogHeader>

        {/* Spotlight Featured Card */}
        {spotlightVideo && (
          <div
            onClick={() =>
              navigate(`/hentaiplay/video/${encodeURIComponent(spotlightVideo.slug)}`)
            }
            className="theme-dark group relative rounded-3xl overflow-hidden cursor-pointer ring-1 ring-white/[0.08] shadow-lift bg-[#0a0a0f]"
          >
            <div className="relative aspect-[16/8] sm:aspect-[21/8] max-h-[340px] overflow-hidden">
              {spotlightVideo.cover_url ? (
                <img
                  src={spotlightVideo.cover_url}
                  alt={spotlightVideo.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#14141e]">
                  <Film size={44} className="text-gray-600" />
                </div>
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0f] via-[#0a0a0f]/50 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0f]/90 via-[#0a0a0f]/45 to-transparent w-full sm:w-3/4" />

              <div className="absolute bottom-5 left-5 right-5 sm:bottom-7 sm:left-7 z-10 max-w-2xl space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-violet-600 text-[#fff]">
                    #1 Trending Hari Ini
                  </span>
                  {spotlightVideo.categories?.[0] && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-white/15 backdrop-blur-md text-gray-200">
                      #{spotlightVideo.categories[0]}
                    </span>
                  )}
                </div>
                <h2 className="font-display font-extrabold text-xl sm:text-3xl text-white line-clamp-1">
                  {spotlightVideo.title}
                </h2>
                <button
                  type="button"
                  className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-white text-[#111] text-xs sm:text-sm font-bold shadow-lg group-hover:scale-105 transition-transform cursor-pointer"
                >
                  <Play size={15} className="fill-current" />
                  <span>Putar Episode</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Landscape Video Grid */}
        {loading ? (
          <MediaSkeletonGrid variant="video" count={12} />
        ) : error ? (
          <div className="py-16 text-center media-card rounded-3xl p-8 max-w-md mx-auto space-y-3">
            <AlertCircle size={36} className="text-rose-400 mx-auto" />
            <p className="text-rose-400 text-sm">{error}</p>
            <button
              type="button"
              onClick={() => fetchVideos(page, search, activeCategory, activeTag, true)}
              className="btn-primary text-xs"
            >
              Coba Lagi
            </button>
          </div>
        ) : gridVideos.length === 0 ? (
          <div className="py-20 text-center media-card rounded-3xl p-8 max-w-md mx-auto space-y-3">
            <Film size={36} className="text-gray-500 mx-auto" />
            <h3 className="text-base font-bold text-white">Tidak Ada Video</h3>
            <p className="text-xs text-gray-400">
              Tidak ditemukan anime dengan filter ini. Coba tagar atau kategori lain.
            </p>
            <button type="button" onClick={handleReset} className="btn-ghost text-xs">
              Tampilkan Semua
            </button>
          </div>
        ) : (
          <>
            <div className="video-grid">
              {gridVideos.map((video, i) => (
                <MediaCard
                  key={video.id || video.slug || i}
                  variant="video"
                  to={`/hentaiplay/video/${encodeURIComponent(video.slug)}`}
                  image={video.cover_url}
                  title={video.title}
                  badge={video.categories?.[0] ? `#${video.categories[0]}` : "Anime HD"}
                  duration={video.duration}
                  metaLeft="HentaiPlay"
                  metaRight="1080p"
                  favItem={{
                    id: video.id || video.slug,
                    link: `/hentaiplay/video/${encodeURIComponent(video.slug)}`,
                    title: video.title,
                    cover_url: video.cover_url,
                    type: "Hentai",
                    source: "HentaiPlay",
                  }}
                />
              ))}
            </div>

            {totalPages > 1 && (
              <CatalogPagination
                page={page}
                totalPages={totalPages}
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
