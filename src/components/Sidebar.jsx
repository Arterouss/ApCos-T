import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link, useLocation } from "react-router-dom";
import { X, ChevronDown, Image, Book, Camera, Video, Heart, Sparkles, Film, Search, Home, Users, FolderArchive, Lock, EyeOff, Flame } from "lucide-react";
import { useVault } from "../context/VaultContext";

// ── Menu Inti ApiCos ────────────────────────────────────────────────────
const coreMenuCategories = [
  {
    title: "Koleksi & Favorit",
    items: [
      { name: "Favorit Saya", path: "/favorites", icon: <Heart size={18} /> },
      { name: "Video Pribadi", path: "/personal", icon: <Film size={18} /> },
      { name: "Foto Pribadi", path: "/personal-photo", icon: <Camera size={18} /> },
    ],
  },
  {
    title: "Manga & Doujin",
    items: [
      { name: "Nhentai", path: "/nhentai", icon: <Sparkles size={18} /> },
      { name: "Doujin Desu", path: "/doujin", icon: <Book size={18} /> },
    ]
  },
  {
    title: "Cinema & Video",
    items: [
      { name: "Reels (Swipe)", path: "/reels", icon: <Flame size={18} /> },
      { name: "Javtiful (JAV HD)", path: "/javtiful", icon: <Film size={18} /> },
      { name: "Jav.Guru", path: "/hanimetv", icon: <Film size={18} /> },
      { name: "HentaiPlay", path: "/hentaiplay", icon: <Film size={18} /> },
      { name: "Porn3dx (3D)", path: "/porn3dx", icon: <Film size={18} /> },
      { name: "CavPorn", path: "/cavporn", icon: <Video size={18} /> },
      { name: "Rule34", path: "/rule34", icon: <Image size={18} /> },
      { name: "Realbooru", path: "/realbooru", icon: <Image size={18} /> },
    ]
  },
  {
    title: "Cosplay & Foto",
    items: [
      { name: "Coomer.su", path: "/coomer", icon: <Users size={18} /> },
      { name: "Fapello", path: "/fapello", icon: <Camera size={18} /> },
      { name: "Bunkr Albums", path: "/balbums", icon: <FolderArchive size={18} /> },
      { name: "Cosplay Tele", path: "/cosplay", icon: <Camera size={18} /> },
    ]
  }
];

const SidebarContent = ({ onClose, location, onOpenSearch }) => {
  const { isUnlocked, lockVault, activateCamouflage } = useVault();
  const menuCategories = coreMenuCategories;

  // Accent system
  const accent = {
    neon: "#ff2d55",
    neonRgb: "255, 45, 85",
    logoGradient: "from-[#ff2d55] via-[#ff6b35] to-[#ffb347]",
    glowColor: "rgba(255, 45, 85, 0.15)",
    activeBg: "bg-[#ff2d55]/10",
    activeBorder: "border-[#ff2d55]/20",
    activeText: "text-[#ff2d55]",
    hoverText: "group-hover:text-[#ff2d55]",
    dotColor: "bg-[#ff2d55]",
    dotGlow: "shadow-[0_0_8px_rgba(255,45,85,0.8)]",
    searchFocus: "focus-within:border-[#ff2d55]/30 focus-within:shadow-[0_0_15px_rgba(255,45,85,0.1)]",
    decorLine: "from-[#ff2d55] via-[#ff6b35] to-[#ffb347]",
  };

  const [expandedCats, setExpandedCats] = useState(() => {
    const active = menuCategories.findIndex(cat => 
      cat.items.some(item => item.path === location.pathname)
    );
    return active !== -1 ? [active] : [0];
  });

  // Auto-expand category on route change
  useEffect(() => {
    const idx = menuCategories.findIndex(cat => 
      cat.items.some(item => item.path === location.pathname)
    );
    if (idx !== -1) {
      setExpandedCats(prev => (prev.includes(idx) ? prev : [...prev, idx]));
    }
  }, [location.pathname, menuCategories]);

  const toggleCategory = (idx) => {
    setExpandedCats(prev => 
      prev.includes(idx) ? prev.filter(i => i !== idx) : [...prev, idx]
    );
  };

  return (
    <div className="flex flex-col h-full relative overflow-hidden"
      style={{
        background: 'linear-gradient(180deg, rgba(12,12,18,0.97) 0%, rgba(8,8,12,0.99) 100%)',
        backdropFilter: 'blur(40px) saturate(180%)',
        WebkitBackdropFilter: 'blur(40px) saturate(180%)',
      }}
    >
      {/* ── Ambient Glow at Top ─────────────────────────────────────── */}
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 w-[300px] h-[200px] rounded-full pointer-events-none opacity-30 blur-[100px]"
        style={{ background: accent.glowColor }}
      />

      {/* ── Border Right (Desktop) ──────────────────────────────────── */}
      <div className="absolute right-0 top-0 bottom-0 w-px bg-gradient-to-b from-white/[0.06] via-white/[0.03] to-transparent" />

      {/* ── Logo & Header ───────────────────────────────────────────── */}
      <div className="relative z-10 px-5 pt-5 pb-3 shrink-0">
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-2.5">
            <Link to="/" onClick={onClose} className="group flex items-center gap-2">
              {/* Logo Mark */}
              <div className="relative w-9 h-9 rounded-xl flex items-center justify-center overflow-hidden shadow-md group-hover:scale-105 transition-transform duration-300"
                style={{
                  border: `1px solid ${accent.neon}40`,
                  boxShadow: `0 0 12px ${accent.neon}25`,
                }}
              >
                <img src="/icon-192x192.png" alt="ApiCos Logo" className="w-full h-full object-cover" />
              </div>
              <div className="flex flex-col">
                <span className={`text-xl font-display font-black tracking-tight bg-clip-text text-transparent bg-gradient-to-r ${accent.logoGradient} group-hover:brightness-125 transition-all duration-300`}>
                  ApiCos
                </span>
                <div className={`h-0.5 w-6 bg-gradient-to-r ${accent.decorLine} rounded-full mt-0 group-hover:w-full transition-all duration-500`} />
              </div>
            </Link>
          </div>
          <button
            onClick={onClose}
            className="md:hidden text-gray-500 hover:text-white transition-colors p-2 hover:bg-white/[0.06] rounded-xl cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* ── Search Quick Trigger ─────────────────────────────────── */}
        <button
          onClick={() => {
            onOpenSearch?.();
            onClose?.();
          }}
          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] text-gray-400 hover:text-white transition-all group cursor-pointer ${accent.searchFocus}`}
        >
          <div className="flex items-center gap-2.5">
            <Search size={15} style={{ color: accent.neon }} className="group-hover:scale-110 transition-transform" />
            <span className="text-xs font-medium">Cari di semua platform...</span>
          </div>
          <kbd className="text-[9px] bg-white/[0.04] border border-white/[0.08] px-1.5 py-0.5 rounded-md text-gray-500 font-mono group-hover:border-white/15 transition-colors">
            ⌘K
          </kbd>
        </button>

        {/* ── Beranda (Home) ───────────────────────────────────────── */}
        <Link
          to="/"
          onClick={onClose}
          className={`relative mt-2 flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all duration-300 group overflow-hidden ${
            location.pathname === "/"
              ? `text-white font-medium ${accent.activeBg} ${accent.activeBorder} border`
              : "text-gray-400 hover:text-white hover:bg-white/[0.04] border border-transparent"
          }`}
        >
          <span className={`relative z-10 transition-all duration-300 ${
            location.pathname === "/" ? `${accent.activeText} scale-110` : accent.hoverText
          }`}>
            <Home size={18} />
          </span>
          <span className="tracking-wide relative z-10 text-sm">Beranda</span>
          {location.pathname === "/" && (
            <motion.div
              layoutId="sidebar-active-pill"
              className={`absolute right-3 w-1.5 h-1.5 rounded-full ${accent.dotColor} ${accent.dotGlow}`}
            />
          )}
        </Link>
      </div>

      {/* ── Separator ─────────────────────────────────────────────── */}
      <div className="h-px mx-5 shrink-0 bg-gradient-to-r from-transparent via-white/[0.06] to-transparent" />

      {/* ── Menu Categories ───────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto px-4 pt-3 pb-6 z-10 space-y-1 scrollbar-none">
        {menuCategories.map((category, idx) => {
          const isExpanded = expandedCats.includes(idx);
          const hasActiveItem = category.items.some(item => item.path === location.pathname);

          return (
            <div key={category.title} className="flex flex-col">
              <button
                onClick={() => toggleCategory(idx)}
                className="flex items-center justify-between w-full text-left py-2.5 px-2 transition-colors duration-200 group rounded-lg hover:bg-white/[0.02]"
              >
                <span className="text-[10px] font-bold uppercase tracking-[0.15em] flex items-center gap-2"
                  style={{ color: hasActiveItem ? accent.neon : 'rgb(107, 114, 128)' }}
                >
                  <span
                    className="w-1 h-1 rounded-full transition-all duration-300"
                    style={{
                      background: hasActiveItem ? accent.neon : 'rgb(75, 85, 99)',
                      boxShadow: hasActiveItem ? `0 0 6px ${accent.neon}80` : 'none',
                    }}
                  />
                  {category.title}
                </span>
                <motion.div
                  animate={{ rotate: isExpanded ? 180 : 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <ChevronDown size={13} className={hasActiveItem ? accent.activeText : "text-gray-600 group-hover:text-white"} />
                </motion.div>
              </button>

              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease: "easeInOut" }}
                    className="overflow-hidden"
                  >
                    <div className="space-y-0.5 pt-0.5 pb-2 pl-1">
                      {category.items.map((item) => {
                        const isActive = location.pathname === item.path;
                        const isPrivateItem = item.path === "/personal" || item.path === "/personal-photo";
                        return (
                          <Link
                            key={item.name}
                            to={item.path}
                            onClick={onClose}
                            className={`relative flex items-center gap-3 px-3 py-2 rounded-xl transition-all duration-300 group overflow-hidden ${
                              isActive
                                ? `text-white font-medium ${accent.activeBg} ${accent.activeBorder} border`
                                : "text-gray-400 hover:text-white hover:bg-white/[0.04] border border-transparent"
                            }`}
                          >
                            <span className={`relative z-10 transition-all duration-300 ${
                              isActive ? `${accent.activeText} scale-110` : accent.hoverText
                            }`}>
                              {item.icon}
                            </span>
                            <span className="tracking-wide relative z-10 text-[13px]">
                              {item.name}
                            </span>
                            {isPrivateItem && !isUnlocked && (
                              <Lock size={12} className="ml-auto text-cyan-400/70 shrink-0 relative z-10" />
                            )}
                            {isActive && (
                              <motion.div
                                layoutId="sidebar-active-pill"
                                className={`absolute right-3 w-1.5 h-1.5 rounded-full ${accent.dotColor} ${accent.dotGlow}`}
                              />
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {/* ── Bottom Section: Quick Stealth & Status ────────────────── */}
      <div className="mt-auto shrink-0 z-10">
        {/* Fade-out separator */}
        <div className="h-px mx-5 bg-gradient-to-r from-transparent via-white/[0.06] to-transparent" />

        {/* Quick Privacy Controls */}
        <div className="px-4 pt-3 pb-1 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onClose?.();
              activateCamouflage();
            }}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.07] text-[11px] font-semibold text-gray-300 hover:text-white transition-all cursor-pointer"
            title="Mode Kamuflase Cepat (Esc 2x)"
          >
            <EyeOff size={13} className="text-gray-400" />
            <span>Kamuflase</span>
          </button>
          {isUnlocked && (
            <button
              type="button"
              onClick={lockVault}
              className="flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-[11px] font-semibold text-rose-300 hover:text-white transition-all cursor-pointer"
              title="Kunci Vault Pribadi"
            >
              <Lock size={12} />
              <span>Kunci</span>
            </button>
          )}
        </div>

        {/* System Status */}
        <div className="px-5 py-3">
          <div className="flex items-center justify-between opacity-50 hover:opacity-100 transition-opacity duration-300">
            <div className="flex items-center gap-2 text-[9px] text-gray-500 font-mono tracking-wider">
              <div className="relative">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <div className="absolute inset-0 w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping opacity-50" />
              </div>
              <span>SYSTEM ONLINE</span>
            </div>
            <span className="text-[9px] text-gray-700 font-mono">v3.0</span>
          </div>
        </div>
      </div>
    </div>
  );
};

const Sidebar = ({ isOpen, onClose, onOpenSearch }) => {
  const location = useLocation();

  const sidebarVariants = {
    closed: {
      x: "-100%",
      transition: { type: "spring", stiffness: 300, damping: 30 },
    },
    open: { x: 0, transition: { type: "spring", stiffness: 300, damping: 30 } },
  };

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
                className="fixed inset-0 z-50"
                style={{
                  background: 'rgba(0,0,0,0.7)',
                  backdropFilter: 'blur(8px)',
                  WebkitBackdropFilter: 'blur(8px)',
                }}
              />
              <motion.div
                initial="closed"
                animate="open"
                exit="closed"
                variants={sidebarVariants}
                className="fixed left-0 top-0 h-full w-72 z-[60]"
                style={{
                  boxShadow: '20px 0 60px rgba(0,0,0,0.8)',
                }}
              >
                <SidebarContent onClose={onClose} location={location} onOpenSearch={onOpenSearch} />
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>

      {/* Desktop Static Sidebar */}
      <div className="hidden md:block fixed left-0 top-0 h-full w-72 z-40">
        <SidebarContent onClose={onClose} location={location} onOpenSearch={onOpenSearch} />
      </div>
    </>
  );
};

export default Sidebar;
