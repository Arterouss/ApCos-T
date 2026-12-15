import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence, LayoutGroup, useDragControls } from "framer-motion";
import { Link, useLocation } from "react-router-dom";
import {
  X,
  ChevronDown,
  Search,
  Home,
  Lock,
  EyeOff,
  Command,
  PanelLeftOpen,
  PanelLeftClose,
} from "lucide-react";
import { useVault } from "../context/VaultContext";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import ThemeToggle from "./ThemeToggle";
import { NAV_CATEGORIES, isPathActive } from "../constants/navigation";

// ── Expanded Nav Item (Desktop Expanded & Tablet Slide-over) ────────────
const ExpandedNavItem = ({ to, icon: Icon, label, active, onClick, trailing }) => (
  <Link
    to={to}
    onClick={onClick}
    className={`group relative flex items-center gap-3 h-10 px-3 rounded-xl text-[13.5px] transition-colors duration-200 ${
      active
        ? "text-white font-semibold"
        : "text-gray-400 hover:text-white hover:bg-white/[0.04]"
    }`}
    aria-current={active ? "page" : undefined}
  >
    {active && (
      <motion.span
        layoutId="sidebar-active-bg"
        className="absolute inset-0 rounded-xl bg-accent/[0.13] border border-accent/25"
        transition={{ type: "spring", stiffness: 420, damping: 34 }}
      />
    )}
    {active && (
      <motion.span
        layoutId="sidebar-active-bar"
        className="absolute left-1 top-2.5 bottom-2.5 w-[3px] rounded-full bg-accent"
        transition={{ type: "spring", stiffness: 420, damping: 34 }}
      />
    )}
    <Icon
      size={18}
      strokeWidth={active ? 2.3 : 1.9}
      className={`relative shrink-0 transition-all duration-200 ${
        active ? "text-accent-soft" : "text-gray-500 group-hover:text-white group-hover:scale-105"
      }`}
    />
    <span className="relative truncate">{label}</span>
    {trailing && <span className="relative ml-auto flex items-center">{trailing}</span>}
  </Link>
);

// ── Compact Rail Item (Tablet Compact Sidebar & Desktop Collapsed Rail) ─
const CompactRailItem = ({ to, icon: Icon, label, active, badge, locked, onTooltip }) => {
  const showTip = (e) => {
    if (typeof window !== "undefined" && !window.matchMedia("(hover: hover)").matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    onTooltip?.({ label, top: rect.top + rect.height / 2 });
  };

  return (
    <Link
      to={to}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      onMouseEnter={showTip}
      onFocus={showTip}
      onMouseLeave={() => onTooltip?.(null)}
      onBlur={() => onTooltip?.(null)}
      className={`group relative flex items-center justify-center w-11 h-11 mx-auto rounded-2xl transition-all duration-200 ${
        active
          ? "bg-accent/[0.16] text-accent-soft border border-accent/30 shadow-soft"
          : "text-gray-400 hover:text-white hover:bg-white/[0.06] border border-transparent"
      }`}
    >
      {active && (
        <span className="absolute -left-2.5 top-3 bottom-3 w-1 rounded-r-full bg-accent" />
      )}
      <Icon
        size={19}
        strokeWidth={active ? 2.3 : 1.9}
        className="transition-transform duration-200 group-hover:scale-110"
      />
      {locked && (
        <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-400" />
      )}
      {!locked && badge && (
        <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-accent" />
      )}
    </Link>
  );
};

// ── Full Expanded Sidebar Content ───────────────────────────────────────
const ExpandedSidebarContent = ({
  onClose,
  location,
  onOpenSearch,
  onToggleRail,
  showCollapseBtn,
}) => {
  const { isUnlocked, lockVault, activateCamouflage } = useVault();

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("apicos_sidebar_collapsed") || "[]");
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("apicos_sidebar_collapsed", JSON.stringify(collapsed));
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  useEffect(() => {
    const activeCat = NAV_CATEGORIES.find((cat) =>
      cat.items.some((item) => isPathActive(location.pathname, item.path))
    );
    if (activeCat && collapsed.includes(activeCat.title)) {
      setCollapsed((prev) => prev.filter((t) => t !== activeCat.title));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  const toggleCategory = (title) => {
    setCollapsed((prev) =>
      prev.includes(title) ? prev.filter((t) => t !== title) : [...prev, title]
    );
  };

  return (
    <div className="flex flex-col h-full bg-surface-50 border-r border-white/[0.06]">
      <div className="px-4 pt-4 pb-3 shrink-0">
        <div className="flex justify-between items-center mb-4 px-1">
          <Link to="/" onClick={onClose} className="group flex items-center gap-2.5">
            <img
              src="/icon-192x192.png"
              alt="ApiCos Logo"
              className="w-9 h-9 rounded-xl object-cover ring-1 ring-white/10 shadow-soft group-hover:scale-105 transition-transform duration-300"
            />
            <div className="leading-tight">
              <span className="block text-lg font-display font-extrabold tracking-tight text-white">
                Api<span className="text-accent-gradient">Cos</span>
              </span>
              <span className="block text-[10px] font-medium text-gray-500">Media Hub Pribadi</span>
            </div>
          </Link>

          {showCollapseBtn ? (
            <button
              type="button"
              onClick={onToggleRail}
              className="icon-btn w-8 h-8 rounded-xl"
              title="Ciutkan sidebar (Ctrl+B)"
              aria-label="Ciutkan sidebar"
            >
              <PanelLeftClose size={16} />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="icon-btn w-8 h-8 rounded-xl"
              aria-label="Tutup menu"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            onOpenSearch?.();
            onClose?.();
          }}
          className="w-full flex items-center gap-2.5 h-10 px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.07] hover:border-accent/30 text-gray-400 hover:text-white transition-all group cursor-pointer"
        >
          <Search size={15} className="text-gray-500 group-hover:text-accent-soft transition-colors" />
          <span className="text-[13px] flex-1 text-left">Cari apa saja…</span>
          <kbd className="hidden md:inline-flex items-center gap-0.5 text-[10px] bg-white/[0.05] border border-white/[0.08] px-1.5 py-0.5 rounded-md text-gray-500 font-mono">
            <Command size={10} />K
          </kbd>
        </button>
      </div>

      <nav
        className="flex-1 overflow-y-auto overscroll-contain px-3.5 pb-4 scrollbar-none"
        aria-label="Menu utama"
      >
        <ExpandedNavItem
          to="/"
          icon={Home}
          label="Beranda"
          active={location.pathname === "/"}
          onClick={onClose}
        />

        {NAV_CATEGORIES.map((category) => {
          const isExpanded = !collapsed.includes(category.title);
          return (
            <div key={category.id} className="mt-4">
              <button
                type="button"
                onClick={() => toggleCategory(category.title)}
                className="flex items-center justify-between w-full px-3 py-1.5 rounded-lg text-[10.5px] font-bold uppercase tracking-[0.12em] text-gray-500 hover:text-gray-300 transition-colors cursor-pointer"
                aria-expanded={isExpanded}
              >
                <span>{category.title}</span>
                <motion.span animate={{ rotate: isExpanded ? 0 : -90 }} transition={{ duration: 0.2 }}>
                  <ChevronDown size={14} />
                </motion.span>
              </button>

              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="space-y-0.5 pt-1">
                      {category.items.map((item) => {
                        const active = isPathActive(location.pathname, item.path);
                        let trailing = null;
                        if (item.private && !isUnlocked) {
                          trailing = <Lock size={12} className="text-gray-500" />;
                        } else if (item.badge) {
                          trailing = (
                            <span className="text-[9.5px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-accent/15 text-accent-soft">
                              {item.badge}
                            </span>
                          );
                        }
                        return (
                          <ExpandedNavItem
                            key={item.path}
                            to={item.path}
                            icon={item.icon}
                            label={item.name}
                            active={active}
                            onClick={onClose}
                            trailing={trailing}
                          />
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </nav>

      <div className="shrink-0 px-3.5 pt-3 pb-4 border-t border-white/[0.06] space-y-2.5">
        <ThemeToggle variant="segment" />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onClose?.();
              activateCamouflage();
            }}
            className="flex-1 flex items-center justify-center gap-1.5 h-9 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] text-[12px] font-semibold text-gray-300 hover:text-white transition-all cursor-pointer active:scale-[0.97]"
            title="Mode Kamuflase Cepat (Esc 2x)"
          >
            <EyeOff size={14} />
            <span>Kamuflase</span>
          </button>
          {isUnlocked && (
            <button
              type="button"
              onClick={lockVault}
              className="flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl bg-accent/10 hover:bg-accent/20 border border-accent/25 text-[12px] font-semibold text-accent-soft transition-all cursor-pointer active:scale-[0.97]"
              title="Kunci Vault Pribadi"
            >
              <Lock size={13} />
              <span>Kunci</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ── Compact Icon Rail Sidebar (Tablet Default & Desktop Collapsed) ──────
const CompactSidebarContent = ({ location, onOpenSearch, onExpand }) => {
  const { isUnlocked, activateCamouflage } = useVault();
  const [tooltip, setTooltip] = useState(null);

  useEffect(() => {
    setTooltip(null);
  }, [location.pathname]);

  return (
    <div className="relative flex flex-col items-center h-full bg-surface-50 border-r border-white/[0.06] py-4 px-2">
      {/* Brand Mark */}
      <Link
        to="/"
        className="w-11 h-11 rounded-2xl flex items-center justify-center overflow-hidden ring-1 ring-white/10 shadow-soft hover:scale-105 transition-transform shrink-0 mb-3"
        title="ApiCos Beranda"
      >
        <img src="/icon-192x192.png" alt="ApiCos" className="w-full h-full object-cover" />
      </Link>

      {/* Quick Search Icon */}
      <button
        type="button"
        onClick={onOpenSearch}
        className="w-11 h-11 rounded-2xl flex items-center justify-center bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] hover:border-accent/30 text-gray-400 hover:text-accent-soft transition-all shrink-0 mb-3 cursor-pointer"
        title="Cari di semua platform (⌘K)"
        aria-label="Cari di semua platform"
      >
        <Search size={18} />
      </button>

      {/* Scrollable Compact Destinations */}
      <nav
        onScroll={() => setTooltip(null)}
        className="flex-1 w-full overflow-y-auto overscroll-contain scrollbar-none space-y-1 py-1"
        aria-label="Menu ringkas"
      >
        <CompactRailItem
          to="/"
          icon={Home}
          label="Beranda"
          active={location.pathname === "/"}
          onTooltip={setTooltip}
        />

        {NAV_CATEGORIES.map((category) => (
          <div key={category.id} className="pt-2 space-y-1">
            <div className="w-6 h-px bg-white/[0.07] mx-auto mb-1.5" />
            {category.items.map((item) => (
              <CompactRailItem
                key={item.path}
                to={item.path}
                icon={item.icon}
                label={item.name}
                active={isPathActive(location.pathname, item.path)}
                badge={item.badge}
                locked={item.private && !isUnlocked}
                onTooltip={setTooltip}
              />
            ))}
          </div>
        ))}
      </nav>

      {/* Bottom Compact Actions */}
      <div className="shrink-0 pt-2.5 border-t border-white/[0.06] w-full flex flex-col items-center gap-2">
        <ThemeToggle className="w-10 h-10 rounded-xl" />
        <button
          type="button"
          onClick={activateCamouflage}
          className="icon-btn w-10 h-10 rounded-xl"
          title="Mode Kamuflase Cepat (Esc 2x)"
          aria-label="Mode Kamuflase"
        >
          <EyeOff size={17} />
        </button>
        {onExpand && (
          <button
            type="button"
            onClick={onExpand}
            className="icon-btn w-10 h-10 rounded-xl text-accent-soft border-accent/25 bg-accent/10"
            title="Perluas sidebar (Ctrl+B)"
            aria-label="Perluas sidebar"
          >
            <PanelLeftOpen size={17} />
          </button>
        )}
      </div>

      {/* Single Fixed Floating Tooltip (never clipped by overflow-y-auto, desktop hover only) */}
      {tooltip && (
        <div
          role="tooltip"
          style={{ top: `${tooltip.top}px` }}
          className="pointer-events-none fixed left-[84px] -translate-y-1/2 px-3 py-1.5 rounded-xl bg-surface-50 border border-white/[0.12] shadow-lift text-xs font-semibold text-white whitespace-nowrap z-50"
        >
          {tooltip.label}
        </div>
      )}
    </div>
  );
};

// ── Mobile Visual Rounded Card Menu Sheet (< md) ────────────────────────
const MobileMenuSheet = ({ location, onClose, onOpenSearch }) => {
  const { isUnlocked, lockVault, activateCamouflage } = useVault();
  const dragControls = useDragControls();
  const closeBtnRef = useRef(null);

  useEffect(() => {
    closeBtnRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <motion.div
      key="mobile-sheet"
      role="dialog"
      aria-modal="true"
      aria-label="Semua Portal ApiCos"
      initial={{ y: "100%" }}
      animate={{ y: 0 }}
      exit={{ y: "100%" }}
      transition={{ type: "spring", stiffness: 380, damping: 36 }}
      drag="y"
      dragControls={dragControls}
      dragListener={false}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0, bottom: 0.45 }}
      onDragEnd={(_, info) => {
        if (info.offset.y > 90 || info.velocity.y > 450) onClose?.();
      }}
      className="fixed inset-x-0 bottom-0 z-[60] max-h-[85dvh] flex flex-col rounded-t-3xl bg-surface-50 border-t border-white/[0.1] shadow-2xl overflow-hidden"
    >
      {/* Drag Handle & Sheet Header (hanya area atas ini yang memicu swipe tutup) */}
      <div className="px-4 pt-2 pb-3 border-b border-white/[0.06] shrink-0">
        <div
          onPointerDown={(e) => dragControls.start(e)}
          className="py-2 -mt-1 cursor-grab active:cursor-grabbing touch-none flex justify-center"
          aria-hidden="true"
        >
          <div className="w-11 h-1.5 rounded-full bg-white/25" />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/icon-192x192.png"
              alt="ApiCos"
              className="w-8 h-8 rounded-xl object-cover ring-1 ring-white/10"
            />
            <div>
              <h2 className="font-display font-extrabold text-sm text-white leading-tight">
                Semua Portal ApiCos
              </h2>
              <p className="text-[11px] text-gray-500">Geser pegangan ke bawah untuk menutup</p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            className="icon-btn w-9 h-9 rounded-xl"
            aria-label="Tutup menu"
          >
            <X size={17} />
          </button>
        </div>

        {/* Quick Search + Controls Row */}
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onClose?.();
              onOpenSearch?.();
            }}
            className="flex-1 flex items-center gap-2 h-10 px-3.5 rounded-xl bg-surface-200 border border-white/[0.08] text-gray-400 text-xs font-medium cursor-pointer"
          >
            <Search size={15} className="text-accent-soft" />
            <span>Cari lintas platform…</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose?.();
              activateCamouflage();
            }}
            className="h-10 px-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-xs font-semibold text-gray-300 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <EyeOff size={14} />
            <span>Kamuflase</span>
          </button>
          {isUnlocked && (
            <button
              type="button"
              onClick={lockVault}
              className="h-10 px-3 rounded-xl bg-accent/15 border border-accent/30 text-xs font-semibold text-accent-soft inline-flex items-center gap-1 cursor-pointer"
            >
              <Lock size={13} />
              <span>Kunci</span>
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Rounded Card Grid (terisolasi dari halaman belakang!) */}
      <div
        className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-4 pt-4 space-y-5 scrollbar-none"
        style={{
          WebkitOverflowScrolling: "touch",
          paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))",
        }}
      >
        {NAV_CATEGORIES.map((category) => (
          <div key={category.id}>
            <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-gray-500 mb-2.5 px-0.5">
              {category.title}
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {category.items.map((item) => {
                const Icon = item.icon;
                const active = isPathActive(location.pathname, item.path);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={onClose}
                    aria-current={active ? "page" : undefined}
                    className={`group flex items-center gap-3 p-3 rounded-2xl border transition-all active:scale-[0.97] ${
                      active
                        ? "bg-accent/[0.14] border-accent/40 shadow-soft"
                        : "bg-surface-100/90 border-white/[0.06] hover:border-white/[0.14]"
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center text-[#fff] bg-gradient-to-br ${item.accent} shrink-0 shadow-soft`}
                    >
                      <Icon size={17} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1 text-xs font-bold text-white truncate">
                        <span className="truncate">{item.name}</span>
                        {item.private && !isUnlocked && (
                          <Lock size={11} className="text-gray-400 shrink-0" />
                        )}
                      </span>
                      <span className="block text-[10.5px] text-gray-500 truncate mt-0.5">
                        {item.desc}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}

        {/* Theme Switcher inside Sheet */}
        <div className="pt-1">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-gray-500 mb-2 px-0.5">
            Tampilan Tema
          </h3>
          <ThemeToggle variant="segment" />
        </div>
      </div>
    </motion.div>
  );
};

// ── Responsive Hybrid Sidebar Wrapper ───────────────────────────────────
const Sidebar = ({
  isOpen,
  onClose,
  onOpenSearch,
  isRailCollapsed = false,
  onToggleRail,
}) => {
  const location = useLocation();

  // Kunci scroll halaman di belakang saat menu mobile / tablet drawer terbuka
  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  return (
    <>
      {/* 1. Mobile Visual Menu Sheet (< md) */}
      <div className="md:hidden">
        <AnimatePresence>
          {isOpen && (
            <>
              <motion.div
                key="mobile-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={onClose}
                aria-hidden="true"
                className="fixed inset-0 z-50 bg-[rgb(0_0_0/0.6)] backdrop-blur-sm touch-none"
              />
              <MobileMenuSheet
                location={location}
                onClose={onClose}
                onOpenSearch={onOpenSearch}
              />
            </>
          )}
        </AnimatePresence>
      </div>

      {/* 2. Tablet Slide-over Full Menu Drawer (md to lg, when expanded on demand) */}
      <div className="hidden md:block lg:hidden">
        <AnimatePresence>
          {isOpen && (
            <>
              <motion.div
                key="tablet-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={onClose}
                aria-hidden="true"
                className="fixed inset-0 z-50 bg-[rgb(0_0_0/0.55)] backdrop-blur-sm touch-none"
              />
              <motion.div
                key="tablet-drawer"
                role="dialog"
                aria-modal="true"
                aria-label="Menu Navigasi"
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", stiffness: 380, damping: 36 }}
                className="fixed left-0 top-0 h-full w-64 z-[60] shadow-2xl"
              >
                <LayoutGroup id="sidebar-tablet-drawer">
                  <ExpandedSidebarContent
                    onClose={onClose}
                    location={location}
                    onOpenSearch={onOpenSearch}
                    showCollapseBtn={false}
                  />
                </LayoutGroup>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>

      {/* 3. Tablet Compact Sidebar (md to lg — permanent compact rail) */}
      <aside
        className="hidden md:block lg:hidden fixed left-0 top-0 h-full w-[76px] z-40"
        aria-label="Sidebar tablet ringkas"
      >
        <CompactSidebarContent
          location={location}
          onOpenSearch={onOpenSearch}
          onExpand={null}
        />
      </aside>

      {/* 4. Desktop Collapsible Sidebar (lg+) */}
      <aside
        className={`hidden lg:block fixed left-0 top-0 h-full z-40 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isRailCollapsed ? "w-[76px]" : "w-64"
        }`}
        aria-label="Sidebar utama"
      >
        {isRailCollapsed ? (
          <CompactSidebarContent
            location={location}
            onOpenSearch={onOpenSearch}
            onExpand={onToggleRail}
          />
        ) : (
          <LayoutGroup id="sidebar-desktop">
            <ExpandedSidebarContent
              onClose={undefined}
              location={location}
              onOpenSearch={onOpenSearch}
              onToggleRail={onToggleRail}
              showCollapseBtn={true}
            />
          </LayoutGroup>
        )}
      </aside>
    </>
  );
};

export default Sidebar;
