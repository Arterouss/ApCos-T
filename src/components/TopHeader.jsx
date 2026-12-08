import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Search,
  Command,
  PanelLeftClose,
  PanelLeftOpen,
  Heart,
  EyeOff,
  Lock,
  Flame,
  ChevronRight,
  Clapperboard,
  BookOpen,
  Images,
} from "lucide-react";
import ThemeToggle from "./ThemeToggle";
import { useVault } from "../context/VaultContext";
import { getRouteMeta, isPathActive } from "../constants/navigation";

const QUICK_SWITCH = [
  { label: "Reels", path: "/reels", icon: Flame },
  { label: "Video", path: "/javtiful", icon: Clapperboard },
  { label: "Manga", path: "/doujin", icon: BookOpen },
  { label: "Galeri", path: "/cosplay", icon: Images },
];

export default function TopHeader({
  isRailCollapsed,
  onToggleRail,
  onOpenMobileMenu,
  onOpenSearch,
}) {
  const location = useLocation();
  const { isUnlocked, lockVault, activateCamouflage } = useVault();
  const meta = getRouteMeta(location.pathname);

  const [scrolled, setScrolled] = useState(false);
  const [hideMobileHeader, setHideMobileHeader] = useState(false);

  useEffect(() => {
    let lastY = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        setScrolled(y > 10);
        if (Math.abs(y - lastY) > 6) {
          setHideMobileHeader(y > lastY && y > 110);
          lastY = y;
        }
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setHideMobileHeader(false);
  }, [location.pathname]);

  // Reels punya floating header full-screen sendiri di HP
  const isReels = location.pathname === "/reels";

  return (
    <>
      {/* ── Desktop & Tablet Sticky Top Header (md+) ─────────────────── */}
      <header
        className={`hidden md:flex sticky top-0 z-30 h-16 px-5 lg:px-8 items-center justify-between gap-4 transition-colors duration-200 ${
          scrolled
            ? "bg-surface/85 backdrop-blur-xl border-b border-white/[0.07] shadow-soft"
            : "bg-surface/65 backdrop-blur-md border-b border-white/[0.04]"
        }`}
      >
        {/* Left: Sidebar Toggle + Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          {/* Desktop: Toggle Collapsible Sidebar */}
          <button
            type="button"
            onClick={onToggleRail}
            className="hidden lg:inline-flex icon-btn w-9 h-9 rounded-xl shrink-0"
            title={isRailCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            aria-label={isRailCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
          >
            {isRailCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>

          {/* Tablet: Buka drawer berlabel penuh jika ingin melihat semua menu */}
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden icon-btn w-9 h-9 rounded-xl shrink-0"
            title="Buka menu lengkap"
            aria-label="Buka menu lengkap"
          >
            <PanelLeftOpen size={17} />
          </button>

          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
            <Link
              to="/"
              className="text-gray-500 hover:text-white font-medium transition-colors hidden xl:inline"
            >
              ApiCos
            </Link>
            <ChevronRight size={14} className="text-gray-600 hidden xl:inline shrink-0" />
            <span className="text-xs font-medium text-gray-500 truncate hidden sm:inline">
              {meta.category}
            </span>
            <ChevronRight size={14} className="text-gray-600 hidden sm:inline shrink-0" />
            {meta.isDetail ? (
              <Link
                to={meta.path}
                className="font-display font-bold text-white hover:text-accent-soft truncate transition-colors"
              >
                {meta.name}
              </Link>
            ) : (
              <span className="font-display font-bold text-white truncate">{meta.name}</span>
            )}
          </nav>
        </div>

        {/* Center: Search Trigger Pill */}
        <div className="flex-1 max-w-md mx-2">
          <button
            type="button"
            onClick={onOpenSearch}
            className="group w-full flex items-center gap-2.5 h-10 px-3.5 rounded-xl bg-surface-200/90 hover:bg-surface-200 border border-white/[0.07] hover:border-accent/35 text-gray-400 hover:text-white transition-all cursor-pointer"
          >
            <Search size={15} className="text-gray-500 group-hover:text-accent-soft transition-colors shrink-0" />
            <span className="text-[13px] truncate flex-1 text-left">
              Cari video, manga, foto, kreator…
            </span>
            <kbd className="inline-flex items-center gap-0.5 text-[10px] bg-white/[0.05] border border-white/[0.08] px-1.5 py-0.5 rounded-md text-gray-500 font-mono shrink-0">
              <Command size={10} />K
            </kbd>
          </button>
        </div>

        {/* Right: Quick Format Pills + Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden xl:flex items-center gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.06] mr-1">
            {QUICK_SWITCH.map((q) => {
              const Icon = q.icon;
              const active = isPathActive(location.pathname, q.path);
              return (
                <Link
                  key={q.path}
                  to={q.path}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                    active
                      ? "bg-accent/15 text-accent-soft"
                      : "text-gray-400 hover:text-white hover:bg-white/[0.04]"
                  }`}
                >
                  <Icon size={13} />
                  <span>{q.label}</span>
                </Link>
              );
            })}
          </div>

          <Link
            to="/favorites"
            className={`icon-btn w-9 h-9 rounded-xl ${
              location.pathname === "/favorites" ? "border-accent/40 text-accent-soft bg-accent/10" : ""
            }`}
            title="Favorit Saya"
            aria-label="Favorit Saya"
          >
            <Heart size={17} />
          </Link>

          <button
            type="button"
            onClick={activateCamouflage}
            className="icon-btn w-9 h-9 rounded-xl"
            title="Mode Kamuflase Cepat (Esc 2x)"
            aria-label="Mode Kamuflase Cepat"
          >
            <EyeOff size={17} />
          </button>

          {isUnlocked && (
            <button
              type="button"
              onClick={lockVault}
              className="icon-btn w-9 h-9 rounded-xl border-accent/30 text-accent-soft bg-accent/10"
              title="Kunci Vault Pribadi"
              aria-label="Kunci Vault Pribadi"
            >
              <Lock size={16} />
            </button>
          )}

          <ThemeToggle className="w-9 h-9 rounded-xl" />
        </div>
      </header>

      {/* ── Mobile Sticky Top Header (< md) ──────────────────────────── */}
      {!isReels && (
        <header
          className={`md:hidden sticky top-0 z-30 px-3.5 h-14 flex items-center justify-between gap-2 transition-all duration-300 ${
            hideMobileHeader ? "-translate-y-full" : "translate-y-0"
          } ${
            scrolled
              ? "bg-surface/90 backdrop-blur-xl border-b border-white/[0.07] shadow-soft"
              : "bg-surface/70 backdrop-blur-md border-b border-white/[0.04]"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Link to="/" className="flex items-center gap-2 shrink-0 active:scale-95 transition-transform">
              <img
                src="/icon-192x192.png"
                alt="ApiCos"
                className="w-8 h-8 rounded-[10px] object-cover ring-1 ring-white/10"
              />
              <span className="font-display font-extrabold text-base tracking-tight text-white">
                Api<span className="text-accent-gradient">Cos</span>
              </span>
            </Link>
            {location.pathname !== "/" && (
              <span className="px-2 py-0.5 rounded-lg bg-accent/12 border border-accent/25 text-[11px] font-semibold text-accent-soft truncate max-w-[140px]">
                {meta.name}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={activateCamouflage}
              className="icon-btn w-9 h-9 rounded-xl"
              aria-label="Mode Kamuflase"
              title="Kamuflase"
            >
              <EyeOff size={16} />
            </button>
            <ThemeToggle className="w-9 h-9 rounded-xl" />
            <button
              type="button"
              onClick={onOpenSearch}
              className="icon-btn w-9 h-9 rounded-xl"
              aria-label="Cari di semua platform"
              title="Pencarian Cepat"
            >
              <Search size={17} />
            </button>
          </div>
        </header>
      )}
    </>
  );
}
