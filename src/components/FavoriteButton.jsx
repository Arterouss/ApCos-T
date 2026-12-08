import React from "react";
import { Heart } from "lucide-react";
import { useFavorites } from "../hooks/useFavorites";

export default function FavoriteButton({
  item,
  size = 18,
  variant = "icon", // "icon" | "card" | "detail" | "banner"
  showText = false,
  className = "",
}) {
  const { isFavorite, toggleFavorite } = useFavorites();
  if (!item) return null;

  const key = item.id || item.link;
  const active = isFavorite(key);

  const handleClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleFavorite(item);
  };

  if (variant === "card") {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-label={active ? "Hapus dari Favorit" : "Simpan ke Favorit"}
        title={active ? "Hapus dari Favorit" : "Simpan ke Favorit"}
        className={`p-2 rounded-xl backdrop-blur-md transition-all duration-200 active:scale-90 cursor-pointer z-10 ${
          active
            ? "bg-gradient-to-br from-violet-600 to-indigo-600 text-[#ffffff] shadow-accent border border-violet-400/50 scale-105"
            : "bg-[rgb(0_0_0/0.55)] hover:bg-[rgb(0_0_0/0.78)] text-[#e2e3eb] hover:text-[#ffffff] border border-[rgb(255_255_255/0.14)]"
        } ${className}`}
      >
        <Heart size={size} className={active ? "fill-current" : ""} />
      </button>
    );
  }

  if (variant === "banner" || variant === "detail") {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-label={active ? "Hapus dari Favorit" : "Simpan ke Favorit"}
        title={active ? "Hapus dari Favorit" : "Simpan ke Favorit"}
        className={`inline-flex items-center gap-2 h-11 px-4 rounded-full font-semibold text-xs sm:text-sm transition-all duration-200 active:scale-95 cursor-pointer shrink-0 ${
          active
            ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-[#ffffff] shadow-accent border border-violet-400/50"
            : variant === "banner"
              ? "bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border border-white/15"
              : "glass-card text-gray-300 hover:text-white border border-white/10 hover:border-accent/40"
        } ${className}`}
      >
        <Heart size={size} className={active ? "fill-current" : ""} />
        {showText && <span>{active ? "Tersimpan" : "Favorit"}</span>}
      </button>
    );
  }

  // Default "icon"
  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={active ? "Hapus dari Favorit" : "Simpan ke Favorit"}
      title={active ? "Hapus dari Favorit" : "Simpan ke Favorit"}
      className={`p-2.5 rounded-xl transition-all active:scale-90 cursor-pointer shrink-0 ${
        active
          ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-[#ffffff] shadow-accent border border-violet-400/50"
          : "glass-card text-gray-400 hover:text-white hover:border-accent/40"
      } ${className}`}
    >
      <Heart size={size} className={active ? "fill-current" : ""} />
    </button>
  );
}
