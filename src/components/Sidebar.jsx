import React, { useState, useEffect } from "react";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";
import { Link, useLocation } from "react-router-dom";
import {
  X,
  ChevronDown,
  Image,
  Images,
  Book,
  BookOpen,
  Camera,
  Video,
  Heart,
  Film,
  Search,
  Home,
  Users,
  FolderArchive,
  Lock,
  EyeOff,
  Flame,
  Tv,
  Clapperboard,
  CirclePlay,
  Box,
  Shirt,
  Command,
} from "lucide-react";
import { useVault } from "../context/VaultContext";
import ThemeToggle from "./ThemeToggle";

// ── Menu Inti ApiCos ────────────────────────────────────────────────────
const coreMenuCategories = [
  {
    title: "Koleksi Saya",
    items: [
      { name: "Favorit", path: "/favorites", icon: Heart },
      { name: "Video Pribadi", path: "/personal", icon: Film, private: true },
      { name: "Foto Pribadi", path: "/personal-photo", icon: Camera, private: true },
    ],
  },
  {
    title: "Video",
    items: [
      { name: "Reels", path: "/reels", icon: Flame, badge: "Swipe" },
      { name: "Javtiful", path: "/javtiful", icon: Clapperboard },
      { name: "Jav.Guru", path: "/hanimetv", icon: Tv },
      { name: "HentaiPlay", path: "/hentaiplay", icon: CirclePlay },
      { name: "Porn3dx", path: "/porn3dx", icon: Box },
      { name: "CavPorn", path: "/cavporn", icon: Video },
    ],
  },
  {
    title: "Manga & Doujin",
    items: [
      { name: "Nhentai", path: "/nhentai", icon: BookOpen },
      { name: "Doujin Desu", path: "/doujin", icon: Book },
    ],
  },
  {
    title: "Galeri & Foto",
    items: [
      { name: "Rule34", path: "/rule34", icon: Image },
      { name: "Realbooru", path: "/realbooru", icon: Images },
      { name: "Coomer", path: "/coomer", icon: Users },
      { name: "Fapello", path: "/fapello", icon: Camera },
      { name: "Bunkr Albums", path: "/balbums", icon: FolderArchive },
      { name: "Cosplay Tele", path: "/cosplay", icon: Shirt },
    ],
  },
];

const isPathActive = (pathname, itemPath) =>
  pathname === itemPath || pathname.startsWith(`${itemPath}/`);

const NavItem = ({ to, icon: Icon, label, active, onClick, trailing }) => (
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
        className="absolute inset-0 rounded-xl bg-accent/[0.12] border border-accent/25"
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
        active ? "text-accent-soft" : "text-gray-500 group-hover:text-white group-hover:scale-110"
      }`}
    />
    <span className="relative truncate">{label}</span>
    {trailing && <span className="relative ml-auto flex items-center">{trailing}</span>}
  </Link>
);

const SidebarContent = ({ onClose, location, onOpenSearch }) => {
  const { isUnlocked, lockVault, activateCamouflage } = useVault();
  const menuCategories = coreMenuCategories;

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

  // Pastikan grup berisi halaman aktif selalu terbuka
  useEffect(() => {
    const activeCat = menuCategories.find((cat) =>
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
      {/* ── Logo & Header ───────────────────────────────────────────── */}
      <div className="px-4 pt-5 pb-3 shrink-0">
        <div className="flex justify-between items-center mb-5 px-1">
          <Link to="/" onClick={onClose} className="group flex items-center gap-2.5">
            <img
              src="/icon-192x192.png"
              alt="ApiCos Logo"
              className="w-9 h-9 rounded-xl object-cover ring-1 ring-white/10 shadow-soft group-hover:scale-105 group-hover:rotate-[-4deg] transition-transform duration-300"
            />
            <div className="leading-tight">
              <span className="block text-lg font-display font-extrabold tracking-tight text-white">
                Api<span className="text-accent-gradient">Cos</span>
              </span>
              <span className="block text-[10px] font-medium text-gray-500">Media Hub Pribadi</span>
            </div>
          </Link>
          <button
            onClick={onClose}
            className="md:hidden icon-btn w-9 h-9"
            aria-label="Tutup menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* ── Search Quick Trigger ─────────────────────────────────── */}
        <button
          onClick={() => {
            onOpenSearch?.();
            onClose?.();
          }}
          className="w-full flex items-center gap-2.5 h-10 px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/[0.07] hover:border-accent/30 text-gray-400 hover:text-white transition-all group cursor-pointer"
        >
          <Search size={16} className="text-gray-500 group-hover:text-accent-soft transition-colors" />
          <span className="text-[13px] flex-1 text-left">Cari apa saja…</span>
          <kbd className="hidden md:inline-flex items-center gap-0.5 text-[10px] bg-white/[0.05] border border-white/[0.08] px-1.5 py-0.5 rounded-md text-gray-500 font-mono">
            <Command size={10} />K
          </kbd>
        </button>
      </div>

      {/* ── Menu ────────────────────────────────────────────────────── */}
      <nav className="flex-1 overflow-y-auto px-4 pb-4 scrollbar-none" aria-label="Menu utama">
        <div className="pl-0">
          <NavItem
            to="/"
            icon={Home}
            label="Beranda"
            active={location.pathname === "/"}
            onClick={onClose}
          />
        </div>

        {menuCategories.map((category) => {
          const isExpanded = !collapsed.includes(category.title);
          return (
            <div key={category.title} className="mt-4">
              <button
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
                          <NavItem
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

      {/* ── Bottom: Tema & Privasi ──────────────────────────────────── */}
      <div className="shrink-0 px-4 pt-3 pb-4 border-t border-white/[0.06] space-y-2.5">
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

const Sidebar = ({ isOpen, onClose, onOpenSearch }) => {
  const location = useLocation();

  // Tutup drawer dengan tombol Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  return (
    <>
      {/* Mobile Drawer */}
      <div className="md:hidden">
        <AnimatePresence>
          {isOpen && (
            <>
              <motion.div
                key="backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={onClose}
                className="fixed inset-0 z-50 bg-[rgb(0_0_0/0.55)] backdrop-blur-sm"
              />
              <motion.div
                key="drawer"
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", stiffness: 380, damping: 36 }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={{ left: 0.4, right: 0 }}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -80 || info.velocity.x < -400) onClose?.();
                }}
                className="fixed left-0 top-0 h-full w-[82%] max-w-[300px] z-[60] shadow-2xl"
              >
                <LayoutGroup id="sidebar-mobile">
                  <SidebarContent onClose={onClose} location={location} onOpenSearch={onOpenSearch} />
                </LayoutGroup>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>

      {/* Desktop Static Sidebar */}
      <aside className="hidden md:block fixed left-0 top-0 h-full w-64 z-40">
        <LayoutGroup id="sidebar-desktop">
          <SidebarContent onClose={onClose} location={location} onOpenSearch={onOpenSearch} />
        </LayoutGroup>
      </aside>
    </>
  );
};

export default Sidebar;
