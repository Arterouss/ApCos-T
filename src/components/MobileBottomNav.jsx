import React from "react";
import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Home, Search, Heart, LayoutGrid, Flame } from "lucide-react";
import { usePortalMode } from "../context/PortalContext";

const TabItem = ({ to, onClick, icon: Icon, label, active, ariaLabel }) => {
  const content = (
    <>
      <span className="relative flex items-center justify-center w-12 h-8">
        {active && (
          <motion.span
            layoutId="mobile-nav-active"
            className="absolute inset-0 rounded-full bg-accent/[0.16]"
            transition={{ type: "spring", stiffness: 450, damping: 34 }}
          />
        )}
        <Icon
          size={20}
          strokeWidth={active ? 2.4 : 1.9}
          className={`relative transition-colors ${active ? "text-accent-soft" : ""} ${
            active && Icon === Heart ? "fill-current" : ""
          }`}
        />
      </span>
      <span className={`text-[10.5px] leading-none ${active ? "font-bold text-white" : "font-medium"}`}>
        {label}
      </span>
    </>
  );

  const className = `flex-1 flex flex-col items-center gap-1 py-1.5 rounded-2xl transition-colors active:scale-95 cursor-pointer ${
    active ? "text-white" : "text-gray-500 hover:text-gray-300"
  }`;

  if (to) {
    return (
      <Link to={to} className={className} aria-label={ariaLabel || label} aria-current={active ? "page" : undefined}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={className} aria-label={ariaLabel || label}>
      {content}
    </button>
  );
};

export default function MobileBottomNav({ onOpenSidebar, onOpenSearch }) {
  const location = useLocation();
  const { isReaderOpen } = usePortalMode();

  const isHome = location.pathname === "/";
  const isReels = location.pathname === "/reels";
  const isFavorites = location.pathname === "/favorites";

  // Sembunyikan saat membaca manga / mode reader
  if (
    isReaderOpen ||
    location.pathname.startsWith("/doujin/chapter") ||
    (typeof document !== "undefined" && document.body?.classList?.contains("reader-active"))
  ) {
    return null;
  }

  return (
    <nav
      className="mobile-bottom-nav md:hidden fixed inset-x-0 bottom-0 z-40 px-3"
      style={{ paddingBottom: "max(0.6rem, env(safe-area-inset-bottom, 0.6rem))" }}
      aria-label="Mobile Navigation"
    >
      <div className="relative flex items-end justify-between gap-1 px-1.5 pt-1.5 pb-1 rounded-[22px] bg-surface-50/90 backdrop-blur-xl border border-white/[0.08] shadow-lift">
        <TabItem to="/" icon={Home} label="Beranda" active={isHome} />
        <TabItem onClick={onOpenSearch} icon={Search} label="Cari" ariaLabel="Cari Cepat" />

        {/* Reels — tombol tengah */}
        <Link
          to="/reels"
          className="flex-1 flex flex-col items-center gap-1 -mt-5 group"
          aria-label="Buka Reels"
          aria-current={isReels ? "page" : undefined}
        >
          <span
            className={`w-[52px] h-[52px] rounded-2xl flex items-center justify-center text-white bg-gradient-to-br from-violet-500 to-indigo-600 shadow-accent ring-4 ring-surface transition-transform duration-200 group-active:scale-90 ${
              isReels ? "scale-105" : ""
            }`}
          >
            <Flame size={22} className="fill-white/25" />
          </span>
          <span className={`text-[10.5px] leading-none ${isReels ? "font-bold text-white" : "font-medium text-gray-500"}`}>
            Reels
          </span>
        </Link>

        <TabItem to="/favorites" icon={Heart} label="Favorit" active={isFavorites} />
        <TabItem onClick={onOpenSidebar} icon={LayoutGrid} label="Menu" ariaLabel="Buka Menu Lengkap" />
      </div>
    </nav>
  );
}
