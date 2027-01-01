import React, { useState, useEffect } from "react";
import { BookOpen, Heart, CheckCircle2 } from "lucide-react";
import { isNhentaiRead } from "../../utils/nhentaiRead";
import { filterBlockedTags } from "../../utils/contentFilter";
import FavoriteButton from "../FavoriteButton";

export default function NhentaiCard({ gallery, onClick }) {
  const rawThumbUrl = `https://t.nhentai.net/${gallery.thumbnail}`;
  const thumbUrl = `/api/nhentai/image?url=${encodeURIComponent(rawThumbUrl)}`;
  const title = gallery.english_title || gallery.japanese_title || "Unknown Title";

  const displayTags = gallery.tags ? filterBlockedTags(gallery.tags).slice(0, 3) : [];
  const [read, setRead] = useState(() => isNhentaiRead(gallery.id));
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const handler = () => setRead(isNhentaiRead(gallery.id));
    window.addEventListener("nhentai-read-update", handler);
    return () => window.removeEventListener("nhentai-read-update", handler);
  }, [gallery.id]);

  return (
    <article
      onClick={() => onClick(gallery)}
      className={`media-card group relative overflow-hidden cursor-pointer flex flex-col h-full ${
        read ? "ring-1 ring-emerald-500/40" : ""
      }`}
    >
      <FavoriteButton
        item={{
          id: `nhentai-${gallery.id}`,
          link: `/nhentai?id=${gallery.id}`,
          title,
          cover_url: thumbUrl,
          type: "Manga",
          source: "Nhentai",
        }}
        variant="card"
        className="absolute top-2.5 right-2.5 z-20"
      />

      <div className="relative aspect-[2/3] overflow-hidden bg-surface-200">
        {!loaded && <div className="absolute inset-0 skeleton" />}
        <img
          src={thumbUrl}
          alt={title}
          onLoad={() => setLoaded(true)}
          className={`w-full h-full object-cover transition-all duration-500 ease-out md:group-hover:scale-[1.05] ${
            loaded ? "opacity-100" : "opacity-0"
          }`}
          loading="lazy"
          decoding="async"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[rgb(0_0_0/0.75)] via-[rgb(0_0_0/0.2)] to-transparent" />

        {/* Top-Left: Read Status or Page Count */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-1.5 z-10">
          {read ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/90 backdrop-blur-md text-[10px] font-bold text-[#fff]">
              <CheckCircle2 size={11} />
              Dibaca
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[rgb(0_0_0/0.65)] backdrop-blur-md text-[10px] font-bold text-[#fff] border border-[rgb(255_255_255/0.14)]">
              <BookOpen size={11} />
              {gallery.num_pages} hal
            </span>
          )}
        </div>

        {/* Bottom Metadata Row */}
        <div className="pointer-events-none absolute bottom-2.5 inset-x-2.5 flex items-center justify-between text-[10.5px] z-10">
          {gallery.num_favorites > 0 ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[rgb(0_0_0/0.68)] backdrop-blur-md font-semibold text-[#fff]">
              <Heart size={10} className="text-violet-400 fill-violet-400" />
              {gallery.num_favorites}
            </span>
          ) : (
            <span />
          )}
          {read && (
            <span className="px-2 py-0.5 rounded-md bg-[rgb(0_0_0/0.68)] backdrop-blur-md font-mono font-semibold text-[#fff]">
              {gallery.num_pages}p
            </span>
          )}
        </div>
      </div>

      <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between gap-2 bg-surface-50">
        <h3
          className={`text-[13px] sm:text-[13.5px] font-semibold line-clamp-2 leading-snug transition-colors ${
            read
              ? "text-emerald-400 group-hover:text-emerald-300"
              : "text-gray-100 group-hover:text-accent-soft"
          }`}
          title={title}
        >
          {title}
        </h3>

        {displayTags.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-1 border-t border-white/[0.05]">
            {displayTags.map((tag) => {
              const tagName = tag.name || tag;
              return (
                <span
                  key={tag.id || tag}
                  className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-white/[0.05] text-gray-400 truncate max-w-[96px]"
                >
                  {tagName}
                </span>
              );
            })}
          </div>
        )}
      </div>
    </article>
  );
}
