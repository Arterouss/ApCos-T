import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  Search,
  BookOpen,
  X,
  ChevronDown,
  ChevronUp,
  Tag,
} from "lucide-react";
import { useNhentai } from "../hooks/useNhentai";
import NhentaiCard from "../components/Nhentai/NhentaiCard";
import NhentaiViewer from "../components/Nhentai/NhentaiViewer";
import {
  CatalogHeader,
  MediaSkeletonGrid,
  CatalogPagination,
} from "../components/ui/CatalogKit";
import { useModalBack } from "../hooks/useModalBack";
import {
  usePersistentState,
  useScrollRestoration,
  getCachedFeed,
} from "../hooks/usePersistentState";
import { filterBlockedTags } from "../utils/contentFilter";

const ALL_TAGS = filterBlockedTags([
  { label: "Netorare", value: "netorare" },
  { label: "Gyaru", value: "gyaru" },
  { label: "Milf", value: "milf" },
  { label: "School Uniform", value: "schoolgirl uniform" },
  { label: "Ahegao", value: "ahegao" },
  { label: "Elf", value: "elf" },
  { label: "Harem", value: "harem" },
  { label: "Incest", value: "incest" },
  { label: "Tentacles", value: "tentacles" },
  { label: "Yuri", value: "yuri" },
  { label: "Nurse", value: "nurse" },
  { label: "Teacher", value: "teacher" },
  { label: "Mind Control", value: "mind control" },
  { label: "Mind Break", value: "mind break" },
  { label: "Pregnant", value: "pregnant" },
  { label: "Impregnation", value: "impregnation" },
  { label: "Bondage", value: "bondage" },
  { label: "X-Ray", value: "x-ray" },
  { label: "Cheating", value: "cheating" },
  { label: "Blowjob", value: "blowjob" },
  { label: "Full Color", value: "full color" },
  { label: "Uncensored", value: "uncensored" },
]);

const SORT_OPTIONS = [
  { value: "", label: "Terbaru" },
  { value: "popular-today", label: "Populer Hari Ini" },
  { value: "popular-week", label: "Populer Minggu Ini" },
  { value: "popular", label: "Populer Sepanjang Waktu" },
];

const INITIAL_SHOW = 14;

export default function NhentaiPage() {
  const {
    galleries,
    loading,
    error,
    hasMore,
    searchGalleries,
    goToPage,
    currentSearch,
    currentSort,
    page,
  } = useNhentai();

  const [selectedGallery, setSelectedGallery] = useState(null);
  const [selectedGalleryIdx, setSelectedGalleryIdx] = useState(-1);

  const openGallery = useCallback((gallery, idx) => {
    setSelectedGallery(gallery);
    setSelectedGalleryIdx(idx);
  }, []);

  const closeGallery = useCallback(() => {
    window.dispatchEvent(new Event("nhentai-read-update"));
    setSelectedGallery(null);
    setSelectedGalleryIdx(-1);
  }, []);

  useModalBack(!!selectedGallery, closeGallery);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const idFromUrl = params.get("id") || params.get("read");
    if (idFromUrl && (!selectedGallery || String(selectedGallery.id) !== String(idFromUrl))) {
      setSelectedGallery({ id: idFromUrl });
      setSelectedGalleryIdx(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [searchInput, setSearchInput] = usePersistentState("nhentai_search_input", "");
  const [tagSearch, setTagSearch] = useState("");
  const [activeTag, setActiveTag] = usePersistentState("nhentai_active_tag", "");
  const [showAllTags, setShowAllTags] = useState(false);
  const [showTagDrawer, setShowTagDrawer] = useState(false);

  useScrollRestoration("nhentai", !loading);

  const didInitRef = useRef(false);
  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;
    const cached = getCachedFeed("nhentai");
    if (cached && cached.galleries?.length > 0) return;
    searchGalleries(activeTag || searchInput || currentSearch || "", currentSort || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const prevSearchInputRef = useRef(searchInput);
  useEffect(() => {
    if (prevSearchInputRef.current === searchInput) return;
    prevSearchInputRef.current = searchInput;
    const t = setTimeout(() => {
      if (searchInput.trim()) {
        setActiveTag("");
        searchGalleries(searchInput.trim(), currentSort);
      }
    }, 500);
    return () => clearTimeout(t);
  }, [searchInput, currentSort, searchGalleries, setActiveTag]);

  const handleTagClick = (tagValue) => {
    const next = activeTag === tagValue ? "" : tagValue;
    setActiveTag(next);
    setTagSearch("");
    setSearchInput("");
    searchGalleries(next, currentSort);
  };

  const handleSortChange = (val) => {
    searchGalleries(activeTag || searchInput || currentSearch, val);
  };

  const handleClearAll = () => {
    setActiveTag("");
    setSearchInput("");
    setTagSearch("");
    searchGalleries("", currentSort);
  };

  const filteredTags = tagSearch.trim()
    ? ALL_TAGS.filter(
        (t) =>
          t.label.toLowerCase().includes(tagSearch.toLowerCase()) ||
          t.value.toLowerCase().includes(tagSearch.toLowerCase())
      )
    : showAllTags
      ? ALL_TAGS
      : ALL_TAGS.slice(0, INITIAL_SHOW);

  const activeTagObj = ALL_TAGS.find((t) => t.value === activeTag);

  return (
    <div className="min-h-screen text-white pt-5 md:pt-7 px-4 sm:px-6 lg:px-8 pb-24">
      {selectedGallery && (
        <NhentaiViewer
          gallery={selectedGallery}
          galleries={galleries}
          currentIdx={selectedGalleryIdx}
          onNavigate={openGallery}
          onClose={closeGallery}
        />
      )}

      <div className="max-w-7xl mx-auto">
        <CatalogHeader
          badge="Doujinshi Library"
          icon={BookOpen}
          title="NHentai Catalog"
          subtitle={
            activeTag
              ? `Menampilkan tag: ${activeTagObj?.label || activeTag}`
              : currentSearch
                ? `Hasil pencarian untuk "${currentSearch}"`
                : "Pustaka doujinshi & manga lengkap dalam kartu portrait beresolusi tinggi."
          }
          searchSlot={
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
              />
              <input
                type="text"
                placeholder="Cari judul, tag, atau kode 6 digit..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="glass-input w-full py-2.5 pl-10 pr-9 text-xs sm:text-sm text-white placeholder-gray-500"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    searchGalleries(activeTag || "", currentSort);
                  }}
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
              {SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => handleSortChange(opt.value)}
                  className={`chip ${(currentSort || "") === opt.value ? "chip-active" : ""}`}
                >
                  {opt.label}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setShowTagDrawer((v) => !v)}
                className={`chip ${showTagDrawer || activeTag ? "chip-active" : ""}`}
              >
                <Tag size={13} />
                <span>{activeTag ? activeTagObj?.label || activeTag : "Filter Tag"}</span>
              </button>
            </div>

            {(activeTag || searchInput) && (
              <button
                type="button"
                onClick={handleClearAll}
                className="chip border-rose-500/30 text-rose-400"
              >
                <X size={12} />
                <span>Reset</span>
              </button>
            )}
          </div>

          {showTagDrawer && (
            <div className="mt-4 pt-3 border-t border-white/[0.06] space-y-3">
              <div className="relative max-w-xs">
                <Search
                  size={13}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
                />
                <input
                  type="text"
                  placeholder="Filter tag populer..."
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
                    className={`chip ${activeTag === tag.value ? "chip-active" : ""}`}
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
                      <ChevronDown size={13} /> Tampilkan semua ({ALL_TAGS.length}) tag
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </CatalogHeader>

        {error && !loading && (
          <div className="mb-6 p-4 media-card rounded-2xl border-rose-500/30 text-rose-400 text-sm">
            Terjadi kesalahan: {error}
          </div>
        )}

        {loading ? (
          <MediaSkeletonGrid variant="manga" count={12} />
        ) : galleries.length === 0 && !error ? (
          <div className="py-20 text-center media-card rounded-3xl p-8 max-w-md mx-auto">
            <BookOpen className="text-gray-500 mx-auto mb-3" size={36} />
            <h3 className="text-sm font-bold text-white mb-1">Tidak Ada Hasil</h3>
            <p className="text-xs text-gray-400">
              Coba gunakan kata kunci atau filter tag yang berbeda.
            </p>
          </div>
        ) : (
          <>
            <div className="manga-grid">
              {galleries.map((gallery, idx) => (
                <NhentaiCard
                  key={gallery.id}
                  gallery={gallery}
                  onClick={(g) => openGallery(g, idx)}
                />
              ))}
            </div>

            <CatalogPagination
              page={page}
              hasMore={hasMore}
              loading={loading}
              onPageChange={(next) => goToPage(Math.max(1, next))}
            />
          </>
        )}
      </div>
    </div>
  );
}
