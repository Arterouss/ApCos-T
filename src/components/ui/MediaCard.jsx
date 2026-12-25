import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  Play,
  Film,
  BookOpen,
  Image as ImageIcon,
  Clock,
  Eye,
  Star,
  Link2,
  Check,
  BookmarkPlus,
} from "lucide-react";
import FavoriteButton from "../FavoriteButton";
import { useFavorites } from "../../hooks/useFavorites";

/**
 * Modern Rounded Card Component untuk seluruh halaman (Home & semua katalog):
 * - variant="video" : Landscape (16:9), hover video preview / play button, durasi, kualitas, kategori
 * - variant="manga" : Portrait (2:3), skor / tipe / jumlah halaman, efek sampul buku bersih
 * - variant="photo" : Flexible aspect ratio (natural masonry), cocok di dalam .masonry-grid
 */
export default function MediaCard({
  variant = "video", // "video" | "manga" | "photo"
  to,
  onClick,
  image,
  previewUrl,
  title,
  subtitle,
  badge,
  secondaryBadge,
  duration,
  metaLeft,
  metaRight,
  score,
  views,
  favItem,
  proxyReferer,
  aspectClass,
  masonry = false,
  topRightSlot,
  footerSlot,
  isVideoBadge = false,
  className = "",
}) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savedLater, setSavedLater] = useState(false);
  const { addFavorite, setFavoriteFolder } = useFavorites();

  const handleCopyLink = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!to) return;
    const url = to.startsWith("http") ? to : `${window.location.origin}${to}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleWatchLater = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!favItem) return;
    const id = favItem.id || favItem.link;
    addFavorite({ ...favItem, folder: "Tonton Nanti" });
    setFavoriteFolder(id, "Tonton Nanti");
    setSavedLater(true);
    setTimeout(() => setSavedLater(false), 1800);
  };

  const isManga = variant === "manga";
  const isPhoto = variant === "photo";

  const resolvedAspect =
    aspectClass ||
    (isPhoto ? "" : isManga ? "aspect-[2/3]" : "aspect-video");

  const FallbackIcon = isManga ? BookOpen : isPhoto ? ImageIcon : Film;

  const handleImgError = (e) => {
    if (proxyReferer && !e.currentTarget.dataset.proxied && image?.startsWith("http")) {
      e.currentTarget.dataset.proxied = "true";
      e.currentTarget.src = `/api/proxy?url=${encodeURIComponent(image)}&referer=${encodeURIComponent(proxyReferer)}`;
      return;
    }
    setErrored(true);
  };

  const MediaWrapper = to ? Link : "div";
  const wrapperProps = to
    ? { to, onClick }
    : {
        onClick,
        role: onClick ? "button" : undefined,
        tabIndex: onClick ? 0 : undefined,
        onKeyDown: onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick(e);
              }
            }
          : undefined,
      };

  // Vary min-height slightly for unloaded masonry photos so columns look organic while loading
  const photoPlaceholderClass = !loaded && isPhoto ? "min-h-[190px] sm:min-h-[220px]" : "";

  return (
    <article
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`media-card group relative overflow-hidden flex flex-col ${
        masonry ? "masonry-item" : "h-full"
      } ${onClick || to ? "cursor-pointer" : ""} ${className}`}
    >
      {/* Top-Right Favorite or Custom Action + Hover Quick Actions */}
      {topRightSlot ? (
        <div className="absolute top-2.5 right-2.5 z-20" onClick={(e) => e.stopPropagation()}>
          {topRightSlot}
        </div>
      ) : favItem ? (
        <div className="absolute top-2.5 right-2.5 z-20 flex flex-col items-end gap-1.5">
          <FavoriteButton item={favItem} variant="card" />
          <div className="flex flex-col gap-1 opacity-0 md:group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-200">
            <button
              type="button"
              onClick={handleWatchLater}
              aria-label="Simpan ke Tonton Nanti"
              title={savedLater ? "Tersimpan di Tonton Nanti" : "Simpan ke Tonton Nanti"}
              className="w-8 h-8 rounded-full bg-[rgb(0_0_0/0.68)] hover:bg-accent backdrop-blur-md border border-white/15 text-[#fff] flex items-center justify-center transition-colors cursor-pointer"
            >
              {savedLater ? <Check size={13} /> : <BookmarkPlus size={13} />}
            </button>
            {to && (
              <button
                type="button"
                onClick={handleCopyLink}
                aria-label="Salin link"
                title={copied ? "Link tersalin" : "Salin link"}
                className="w-8 h-8 rounded-full bg-[rgb(0_0_0/0.68)] hover:bg-white/25 backdrop-blur-md border border-white/15 text-[#fff] flex items-center justify-center transition-colors cursor-pointer"
              >
                {copied ? <Check size={13} /> : <Link2 size={13} />}
              </button>
            )}
          </div>
        </div>
      ) : null}

      <MediaWrapper {...wrapperProps} className="flex flex-col flex-1 outline-none">
        {/* Media Visual Frame */}
        <div
          className={`relative w-full overflow-hidden bg-surface-200 ${resolvedAspect} ${photoPlaceholderClass}`}
        >
          {!loaded && !errored && image && (
            <div className="absolute inset-0 skeleton" />
          )}

          {hovered && previewUrl ? (
            <video
              src={previewUrl}
              autoPlay
              muted
              loop
              playsInline
              className="w-full h-full object-cover"
            />
          ) : image && !errored ? (
            <img
              src={image}
              alt={title || "Media"}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onLoad={() => setLoaded(true)}
              onError={handleImgError}
              draggable={false}
              className={`${
                isPhoto ? "w-full h-auto block object-cover" : "w-full h-full object-cover"
              } transition-all duration-500 ease-out md:group-hover:scale-[1.05] ${
                loaded ? "opacity-100" : "opacity-0"
              }`}
            />
          ) : (
            <div
              className={`w-full ${
                isPhoto ? "h-48" : "h-full"
              } flex flex-col items-center justify-center gap-1.5 text-gray-500 bg-surface-200`}
            >
              <FallbackIcon size={28} className="opacity-45" />
              <span className="text-[10px] font-medium opacity-60">Tanpa Pratinjau</span>
            </div>
          )}

          {/* Subtle Bottom Vignette for contrast on overlay pills */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[rgb(0_0_0/0.72)] via-[rgb(0_0_0/0.2)] to-transparent" />

          {/* Top-Left Badges */}
          {(badge || secondaryBadge) && (
            <div className="pointer-events-none absolute top-2.5 left-2.5 right-12 flex flex-wrap items-center gap-1.5 z-10">
              {badge && (
                <span className="max-w-full truncate px-2.5 py-0.5 rounded-lg text-[10px] font-bold tracking-wide bg-[rgb(0_0_0/0.65)] backdrop-blur-md text-[#ffffff] border border-[rgb(255_255_255/0.14)]">
                  {badge}
                </span>
              )}
              {secondaryBadge && (
                <span className="px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-accent/85 backdrop-blur-md text-[#ffffff]">
                  {secondaryBadge}
                </span>
              )}
            </div>
          )}

          {/* Bottom-Left Score / Views Overlay */}
          {(score || views) && (
            <div className="pointer-events-none absolute bottom-2.5 left-2.5 flex items-center gap-1.5 z-10">
              {score && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[rgb(0_0_0/0.68)] backdrop-blur-md text-[10.5px] font-bold text-amber-300">
                  <Star size={10} className="fill-amber-400 text-amber-400" />
                  {score}
                </span>
              )}
              {views && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[rgb(0_0_0/0.65)] backdrop-blur-md text-[10px] font-medium text-[#e5e7eb]">
                  <Eye size={10} />
                  {views}
                </span>
              )}
            </div>
          )}

          {/* Bottom-Right Duration Overlay */}
          {duration && (
            <span className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[rgb(0_0_0/0.75)] backdrop-blur-md text-[10.5px] font-mono font-semibold text-[#ffffff] z-10">
              <Clock size={10} />
              {duration}
            </span>
          )}

          {/* Center Hover Play Indicator (for Video or Video-in-Gallery) */}
          {(variant === "video" || isVideoBadge) && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-250 bg-[rgb(0_0_0/0.18)]">
              <span className="w-11 h-11 rounded-full flex items-center justify-center bg-[rgb(255_255_255/0.94)] text-[#111118] shadow-xl scale-90 group-hover:scale-100 transition-transform duration-250">
                <Play size={18} className="fill-current ml-0.5" />
              </span>
            </div>
          )}
        </div>

        {/* Card Body: Clear Title, Subtitle, & Metadata */}
        {(title || subtitle || metaLeft || metaRight || footerSlot) && (
          <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between gap-1.5 bg-surface-50">
            <div>
              {title && (
                <h3
                  className={`font-semibold text-[13px] sm:text-[13.5px] text-gray-100 group-hover:text-accent-soft transition-colors leading-snug ${
                    isPhoto ? "line-clamp-2" : "line-clamp-2"
                  }`}
                  title={title}
                >
                  {title}
                </h3>
              )}
              {subtitle && (
                <p className="text-[11px] text-gray-500 mt-1 line-clamp-1">{subtitle}</p>
              )}
            </div>

            {(metaLeft || metaRight) && (
              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/[0.05] text-[10.5px] text-gray-500">
                <span className="truncate font-medium">{metaLeft}</span>
                {metaRight && <span className="shrink-0 font-mono">{metaRight}</span>}
              </div>
            )}

            {footerSlot}
          </div>
        )}
      </MediaWrapper>
    </article>
  );
}
