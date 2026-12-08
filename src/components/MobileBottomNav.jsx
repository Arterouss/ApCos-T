import React from "react";
import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { Home, Search, Heart, LayoutGrid, Flame } from "lucide-react";
import { usePortalMode } from "../context/PortalContext";

const NavTab = ({ to, onClick, icon: Icon, label, active, ariaLabel }) => {
  const inner = (
    <>
      <span className="relative flex items-center justify-center w-12 h-7">
        {active && (
          <motion.span
            layoutId="mobile-bottom-pill"
            className="absolute inset-0 rounded-full bg-accent/[0.16] border border-accent/25"
            transition={{ type: "spring", stiffness: 450, damping: 34 }}
          />
        )}
        <Icon
          size={19}
          strokeWidth={active ? 2.4 : 1.9}
          className={`relative transition-transform duration-200 ${
            active ? "text-accent-soft scale-105" : ""
          } ${active && Icon === Heart ? "fill-current" : ""}`}
        />
      </span>
      <span
        className={`text-[10.5px] leading-none tracking-tight transition-colors ${
          active ? "font-bold text-white" : "font-medium text-gray-400"
        }`}
      >
        {label}
      </span>
    </>
  );

  const cls = `flex-1 flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl transition-colors active:scale-95 cursor-pointer ${
    active ? "text-white" : "text-gray-400 hover:text-white"
  }`;

  if (to) {
    return (
      <Link
        to={to}
        className={cls}
        aria-label={ariaLabel || label}
        aria-current={active ? "page" : undefined}
      >
        {inner}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onClick} className={cls} aria-label={ariaLabel || label}>
      {inner}
    </button>
  );
};

export default function MobileBottomNav({ isMenuOpen = false, onOpenSidebar, onOpenSearch }) {
  const location = useLocation();
  const { isReaderOpen } = usePortalMode();

  const isHome = location.pathname === "/" && !isMenuOpen;
  const isReels = location.pathname === "/reels" && !isMenuOpen;
  const isFavorites = location.pathname === "/favorites" && !isMenuOpen;
  const isCatalogMenu =
    isMenuOpen ||
    (!isHome && !isReels && !isFavorites && location.pathname !== "/");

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
      className="mobile-bottom-nav md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface-50/92 backdrop-blur-xl border-t border-white/[0.08] shadow-lift"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      aria-label="Mobile Navigation"
    >
      <div className="flex items-center justify-around px-1.5 py-1">
        <NavTab to="/" icon={Home} label="Beranda" active={isHome} />
        <NavTab onClick={onOpenSearch} icon={Search} label="Cari" ariaLabel="Cari Cepat" />
        <NavTab to="/reels" icon={Flame} label="Reels" active={isReels} />
        <NavTab to="/favorites" icon={Heart} label="Favorit" active={isFavorites} />
        <NavTab
          onClick={onOpenSidebar}
          icon={LayoutGrid}
          label="Menu"
          active={isCatalogMenu}
          ariaLabel="Buka Semua Menu"
        />
      </div>
    </nav>
  );
}
