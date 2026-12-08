import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Header katalog seragam & bersih di semua halaman (Video, Manga, Foto).
 */
export function CatalogHeader({
  badge,
  icon: Icon,
  title,
  subtitle,
  searchSlot,
  actionsSlot,
  children,
}) {
  return (
    <div className="mb-6 sm:mb-8 space-y-4">
      <div className="rounded-3xl bg-surface-50 border border-white/[0.07] shadow-soft p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            {badge && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-accent/12 border border-accent/25 text-accent-soft text-[10.5px] font-bold uppercase tracking-wider mb-2">
                {Icon && <Icon size={12} />}
                <span>{badge}</span>
              </div>
            )}
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-white tracking-tight">
              {title}
            </h1>
            {subtitle && (
              <p className="text-gray-400 text-xs sm:text-sm mt-1 max-w-2xl leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>

          {(searchSlot || actionsSlot) && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto shrink-0">
              {searchSlot && <div className="w-full sm:w-72 md:w-80">{searchSlot}</div>}
              {actionsSlot}
            </div>
          )}
        </div>

        {children && (
          <div className="mt-4 pt-4 border-t border-white/[0.06]">{children}</div>
        )}
      </div>
    </div>
  );
}

/**
 * Skeleton Grid sesuai tipe konten ("video" | "manga" | "masonry").
 */
export function MediaSkeletonGrid({ variant = "video", count = 12 }) {
  if (variant === "masonry") {
    const heights = ["h-48", "h-64", "h-56", "h-72", "h-52", "h-60"];
    return (
      <div className="masonry-grid">
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            className="masonry-item rounded-2xl bg-surface-50 border border-white/[0.06] overflow-hidden p-2.5 space-y-2.5"
          >
            <div className={`skeleton w-full ${heights[i % heights.length]} rounded-xl`} />
            <div className="skeleton h-3.5 w-4/5 rounded-md" />
            <div className="skeleton h-2.5 w-1/2 rounded-md" />
          </div>
        ))}
      </div>
    );
  }

  const isManga = variant === "manga";
  return (
    <div className={isManga ? "manga-grid" : "video-grid"}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl bg-surface-50 border border-white/[0.06] overflow-hidden p-2.5 space-y-2.5"
        >
          <div
            className={`skeleton w-full ${
              isManga ? "aspect-[2/3]" : "aspect-video"
            } rounded-xl`}
          />
          <div className="skeleton h-3.5 w-4/5 rounded-md" />
          <div className="skeleton h-2.5 w-1/2 rounded-md" />
        </div>
      ))}
    </div>
  );
}

/**
 * Pagination modern konsisten untuk katalog.
 */
export function CatalogPagination({
  page,
  totalPages,
  hasMore = true,
  loading = false,
  zeroIndexed = false,
  onPageChange,
}) {
  const displayPage = zeroIndexed ? page + 1 : page;
  const minPage = zeroIndexed ? 0 : 1;

  const getPages = () => {
    const count = totalPages ? Math.min(5, totalPages) : 5;
    let start = Math.max(1, displayPage - Math.floor(count / 2));
    if (totalPages && start + count - 1 > totalPages) {
      start = Math.max(1, totalPages - count + 1);
    }
    return Array.from({ length: count }, (_, idx) => start + idx);
  };

  const canPrev = page > minPage && !loading;
  const canNext = !loading && (totalPages ? displayPage < totalPages : hasMore);

  return (
    <div className="flex items-center justify-center gap-1.5 sm:gap-2 pt-10 flex-wrap">
      <button
        type="button"
        disabled={!canPrev}
        onClick={() => onPageChange(page - 1)}
        className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-surface-50 hover:bg-surface-200 border border-white/[0.08] text-xs font-semibold text-gray-300 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
      >
        <ChevronLeft size={15} />
        <span className="hidden sm:inline">Sebelumnya</span>
      </button>

      {getPages().map((dispNum) => {
        const target = zeroIndexed ? dispNum - 1 : dispNum;
        const active = target === page;
        return (
          <button
            key={dispNum}
            type="button"
            disabled={loading}
            onClick={() => onPageChange(target)}
            className={`w-10 h-10 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              active
                ? "bg-gradient-to-br from-violet-600 to-indigo-600 text-[#ffffff] shadow-accent border border-violet-400/40"
                : "bg-surface-50 hover:bg-surface-200 border border-white/[0.08] text-gray-400 hover:text-white"
            }`}
          >
            {dispNum}
          </button>
        );
      })}

      <button
        type="button"
        disabled={!canNext}
        onClick={() => onPageChange(page + 1)}
        className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-surface-50 hover:bg-surface-200 border border-white/[0.08] text-xs font-semibold text-gray-300 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
      >
        <span className="hidden sm:inline">Berikutnya</span>
        <ChevronRight size={15} />
      </button>
    </div>
  );
}
