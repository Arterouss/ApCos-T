import React from "react";
import { Link } from "react-router-dom";
import { Bug } from "lucide-react";
import FavoriteButton from "./FavoriteButton";

/**
 * Kartu media modern dengan dukungan penuh tema Light & Dark.
 */
const GlassCard = ({
  to,
  title,
  thumb,
  category,
  subtitle,
  fallbackIcon: FallbackIcon = Bug,
  favItem,
}) => {
  return (
    <div className="glass-card group relative flex flex-col rounded-2xl overflow-hidden transition-all duration-200 active:scale-[0.98] md:hover:-translate-y-1 hover:shadow-lift">
      {favItem && (
        <FavoriteButton
          item={favItem}
          variant="card"
          className="absolute top-2 right-2 z-20"
        />
      )}
      <Link
        to={to}
        className="block relative aspect-[2/3] overflow-hidden w-full bg-surface-200"
      >
        {thumb ? (
          <img
            src={thumb}
            alt={title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover transform md:group-hover:scale-105 transition-transform duration-500 ease-out"
            loading="lazy"
            decoding="async"
            onError={(e) => {
              if (!e.target.dataset.proxied && thumb.startsWith("http")) {
                e.target.dataset.proxied = "true";
                e.target.src = `/api/proxy?url=${encodeURIComponent(thumb)}&referer=https://jav.guru/`;
              } else {
                e.target.style.display = "none";
                e.target.parentElement.classList.add(
                  "flex",
                  "items-center",
                  "justify-center"
                );
              }
            }}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-gray-500 bg-surface-200">
            <FallbackIcon size={32} className="mb-2 opacity-40" />
            <span className="text-[10px] opacity-60">No Image</span>
          </div>
        )}

        {/* Hover Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-[rgb(0_0_0/0.85)] via-[rgb(0_0_0/0.2)] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-3">
          <p className="text-[11px] text-[#f1f1f6] line-clamp-3 transform translate-y-2 group-hover:translate-y-0 transition-transform duration-300">
            {title}
          </p>
        </div>

        {/* Category Badge */}
        {category && (
          <div className="absolute top-2 left-2 px-2 py-0.5 rounded-lg text-[10px] font-semibold text-[#ffffff] z-10 max-w-[75%] truncate bg-[rgb(0_0_0/0.62)] backdrop-blur-md border border-[rgb(255_255_255/0.12)]">
            {category}
          </div>
        )}
      </Link>

      {/* Content section */}
      <div className="p-2.5 sm:p-3 flex-1 flex flex-col justify-between bg-surface-50 border-t border-white/[0.06]">
        <h3
          className="text-xs sm:text-sm font-semibold text-gray-100 line-clamp-2 leading-snug group-hover:text-accent-soft transition-colors duration-200"
          title={title}
        >
          {title}
        </h3>
        {subtitle && (
          <p className="text-[10px] text-gray-500 mt-1 truncate">{subtitle}</p>
        )}
      </div>
    </div>
  );
};

export default GlassCard;
