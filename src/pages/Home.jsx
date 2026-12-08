import React, { useState, useEffect, useRef, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  Film,
  ChevronRight,
  ChevronLeft,
  Book,
  BookOpen,
  Camera,
  Flame,
  Clock,
  Box,
  Search,
  Lock,
  Clapperboard,
  CirclePlay,
  Video,
  Shirt,
  Tv,
  Heart,
  ArrowUpRight,
  Command,
} from "lucide-react";
import axios from "axios";
import FavoriteButton from "../components/FavoriteButton";
import { useVault } from "../context/VaultContext";

// Services
import { getHentaiPlayList } from "../services/hentaiPlayService";
import { getPorn3dxList } from "../services/porn3dxService";
import { getDoujinList } from "../services/doujinService";
import { filterBlockedItems } from "../utils/contentFilter";

const DEFAULT_HERO_BG =
  "https://images.unsplash.com/photo-1578632767115-351597cf2477?q=80&w=1920&auto=format&fit=crop";

const greeting = () => {
  const h = new Date().getHours();
  if (h < 4) return "Selamat malam";
  if (h < 11) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 18) return "Selamat sore";
  return "Selamat malam";
};

// ── Quick access tiles ──────────────────────────────────────────────────
const QUICK_LINKS = [
  { name: "Reels", sub: "Swipe video acak", path: "/reels", icon: Flame, tint: "from-violet-500 to-indigo-500" },
  { name: "Javtiful", sub: "JAV HD", path: "/javtiful", icon: Clapperboard, tint: "from-sky-500 to-blue-600" },
  { name: "Jav.Guru", sub: "Streaming JAV", path: "/hanimetv", icon: Tv, tint: "from-cyan-500 to-sky-600" },
  { name: "HentaiPlay", sub: "Anime sub Indo", path: "/hentaiplay", icon: CirclePlay, tint: "from-fuchsia-500 to-purple-600" },
  { name: "Porn3dx", sub: "Animasi 3D", path: "/porn3dx", icon: Box, tint: "from-teal-500 to-emerald-600" },
  { name: "Doujin Desu", sub: "Manga & manhwa", path: "/doujin", icon: Book, tint: "from-amber-500 to-orange-600" },
  { name: "Nhentai", sub: "Doujinshi klasik", path: "/nhentai", icon: BookOpen, tint: "from-purple-500 to-violet-600" },
  { name: "Cosplay", sub: "Galeri Telegram", path: "/cosplay", icon: Shirt, tint: "from-indigo-500 to-blue-600" },
];

// ── Carousel ────────────────────────────────────────────────────────────
const MediaCarousel = ({ title, subtitle, icon: Icon, viewAllLink, children }) => {
  const scrollRef = useRef(null);
  const drag = useRef({ down: false, startX: 0, scrollLeft: 0, moved: false });
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(true);

  const updateArrows = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateArrows();
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(updateArrows);
    ro.observe(el);
    return () => ro.disconnect();
  }, [updateArrows, children]);

  const scroll = (dir) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: (dir === "left" ? -1 : 1) * el.clientWidth * 0.8, behavior: "smooth" });
  };

  const onMouseDown = (e) => {
    const el = scrollRef.current;
    drag.current = { down: true, startX: e.pageX, scrollLeft: el.scrollLeft, moved: false };
  };
  const endDrag = () => {
    drag.current.down = false;
  };
  const onMouseMove = (e) => {
    if (!drag.current.down) return;
    const dx = e.pageX - drag.current.startX;
    if (Math.abs(dx) > 5) drag.current.moved = true;
    if (drag.current.moved) {
      e.preventDefault();
      scrollRef.current.scrollLeft = drag.current.scrollLeft - dx;
    }
  };
  // Cegah klik tak sengaja setelah drag
  const onClickCapture = (e) => {
    if (drag.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      drag.current.moved = false;
    }
  };

  return (
    <section className="mb-10 sm:mb-14">
      <div className="flex items-end justify-between gap-3 px-4 sm:px-8 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          {Icon && (
            <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-accent/10 text-accent-soft shrink-0">
              <Icon size={18} />
            </div>
          )}
          <div className="min-w-0">
            <h2 className="section-title text-[17px] sm:text-xl truncate">{title}</h2>
            {subtitle && <p className="text-xs text-gray-500 truncate">{subtitle}</p>}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {viewAllLink && (
            <Link
              to={viewAllLink}
              className="group/btn inline-flex items-center gap-0.5 text-xs font-semibold text-gray-400 hover:text-accent-soft px-2.5 py-1.5 rounded-lg hover:bg-white/[0.04] transition-colors"
            >
              Lihat semua
              <ChevronRight size={14} className="group-hover/btn:translate-x-0.5 transition-transform" />
            </Link>
          )}
          <button
            onClick={() => scroll("left")}
            disabled={!canLeft}
            className="hidden md:inline-flex icon-btn w-8 h-8 rounded-full disabled:opacity-30 disabled:pointer-events-none"
            aria-label="Geser kiri"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            onClick={() => scroll("right")}
            disabled={!canRight}
            className="hidden md:inline-flex icon-btn w-8 h-8 rounded-full disabled:opacity-30 disabled:pointer-events-none"
            aria-label="Geser kanan"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="relative">
        <div
          ref={scrollRef}
          onScroll={updateArrows}
          onMouseDown={onMouseDown}
          onMouseLeave={endDrag}
          onMouseUp={endDrag}
          onMouseMove={onMouseMove}
          onClickCapture={onClickCapture}
          className="flex gap-3 sm:gap-4 overflow-x-auto scrollbar-none px-4 sm:px-8 pb-2 select-none snap-x snap-mandatory md:snap-none scroll-px-4 md:cursor-grab md:active:cursor-grabbing"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          {children}
        </div>
        {/* Fade tepi kanan */}
        <div
          className={`hidden md:block pointer-events-none absolute right-0 top-0 bottom-2 w-16 bg-gradient-to-l from-surface to-transparent transition-opacity ${
            canRight ? "opacity-100" : "opacity-0"
          }`}
        />
      </div>
    </section>
  );
};

// ── Card ────────────────────────────────────────────────────────────────
const MediaCard = ({
  onClick,
  image,
  title,
  badge,
  duration,
  aspectClass = "aspect-video",
  widthClass = "w-56 sm:w-64",
  favItem,
}) => (
  <div className={`${widthClass} shrink-0 snap-start group relative`}>
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onClick?.()}
      className="cursor-pointer outline-none"
    >
      <div
        className={`relative ${aspectClass} rounded-2xl overflow-hidden bg-surface-200 ring-1 ring-white/[0.06] transition-all duration-300 group-hover:ring-accent/40 group-hover:shadow-lift group-active:scale-[0.98]`}
      >
        {image ? (
          <img
            src={image}
            alt={title}
            className="w-full h-full object-cover transition-transform duration-500 ease-out md:group-hover:scale-[1.06]"
            loading="lazy"
            decoding="async"
            draggable={false}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Film size={28} className="text-gray-600" />
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-[rgb(0_0_0/0.55)] via-transparent to-transparent opacity-80" />

        <div className="absolute top-2 left-2 right-11 flex items-center gap-1.5">
          {badge && (
            <span className="max-w-full truncate text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[rgb(0_0_0/0.55)] backdrop-blur-md text-[#fff]">
              {badge}
            </span>
          )}
        </div>

        {duration && (
          <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[rgb(0_0_0/0.65)] text-[#fff]">
            <Clock size={10} /> {duration}
          </span>
        )}

        <div className="absolute inset-0 hidden md:flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
          <span className="w-12 h-12 rounded-full flex items-center justify-center bg-[rgb(255_255_255/0.95)] text-[#111] shadow-xl scale-90 group-hover:scale-100 transition-transform duration-300">
            <Play size={20} className="fill-current ml-0.5" />
          </span>
        </div>
      </div>

      <h3 className="mt-2.5 px-0.5 text-[13px] sm:text-sm font-semibold text-gray-200 group-hover:text-white line-clamp-2 leading-snug transition-colors">
        {title}
      </h3>
    </div>

    {favItem && (
      <FavoriteButton item={favItem} variant="card" className="absolute top-2 right-2 z-10" />
    )}
  </div>
);

const SkeletonCard = ({ w = "w-56 sm:w-64", aspect = "aspect-video" }) => (
  <div className={`${w} shrink-0 space-y-2.5`}>
    <div className={`skeleton ${aspect} rounded-2xl`} />
    <div className="skeleton h-3 w-4/5 rounded-md" />
    <div className="skeleton h-3 w-1/2 rounded-md" />
  </div>
);

const EmptyRow = ({ icon: Icon, title, desc, to, cta }) => (
  <div className="w-full max-w-md mx-auto py-8 px-6 rounded-2xl glass-card text-center">
    <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-accent/10 text-accent-soft flex items-center justify-center">
      <Icon size={22} />
    </div>
    <h4 className="text-sm font-bold text-white">{title}</h4>
    <p className="text-xs text-gray-400 mt-1 mb-4">{desc}</p>
    {to && (
      <Link to={to} className="btn-primary text-xs py-2 px-4">
        {cta} <ArrowUpRight size={14} />
      </Link>
    )}
  </div>
);

// ── Hero (rotating spotlight) ───────────────────────────────────────────
const HeroSpotlight = ({ items, loading, onPlay, onBrowse }) => {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const slides = items.slice(0, 5);
  const current = slides[index] || null;

  useEffect(() => {
    if (slides.length < 2 || paused) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % slides.length), 6500);
    return () => clearInterval(t);
  }, [slides.length, paused]);

  useEffect(() => {
    if (index >= slides.length) setIndex(0);
  }, [slides.length, index]);

  const go = (dir) => {
    if (!slides.length) return;
    setIndex((i) => (i + dir + slides.length) % slides.length);
  };

  if (loading && !current) {
    return <div className="skeleton rounded-3xl h-[360px] sm:h-[420px] lg:h-[460px]" />;
  }

  const bg = current?.cover_url || current?.thumbnail || DEFAULT_HERO_BG;

  return (
    <div
      className="theme-dark relative rounded-3xl overflow-hidden h-[380px] sm:h-[420px] lg:h-[460px] bg-[#0a0a0f] ring-1 ring-white/[0.06] shadow-lift"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <AnimatePresence initial={false} mode="popLayout">
        <motion.img
          key={bg}
          src={bg}
          alt=""
          initial={{ opacity: 0, scale: 1.06 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 w-full h-full object-cover"
          draggable={false}
        />
      </AnimatePresence>
      <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0f] via-[#0a0a0f]/55 to-[#0a0a0f]/10" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0f]/90 via-[#0a0a0f]/30 to-transparent" />

      {/* Swipe area untuk HP */}
      <motion.div
        className="absolute inset-0"
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.15}
        onDragEnd={(_, info) => {
          if (info.offset.x < -60) go(1);
          else if (info.offset.x > 60) go(-1);
        }}
      />

      <div className="relative z-10 h-full flex flex-col justify-end p-5 sm:p-8 lg:p-10 pointer-events-none">
        <AnimatePresence mode="wait">
          <motion.div
            key={current?.slug || "welcome"}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-2xl"
          >
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-bold uppercase tracking-wider bg-white/15 backdrop-blur-md text-white">
                <Flame size={12} className="text-violet-300" /> Sorotan
              </span>
              {current?.categories?.[0] && (
                <span className="px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-white/10 backdrop-blur-md text-gray-200">
                  {current.categories[0]}
                </span>
              )}
              {current?.duration && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-white/10 backdrop-blur-md text-gray-200">
                  <Clock size={11} /> {current.duration}
                </span>
              )}
            </div>
            <h1 className="font-display font-extrabold text-white tracking-tight leading-[1.1] text-2xl sm:text-4xl lg:text-5xl line-clamp-2">
              {current?.title || "Selamat datang di ApiCos"}
            </h1>
            <p className="mt-3 text-[13px] sm:text-sm text-gray-300 max-w-xl line-clamp-2 leading-relaxed">
              {current?.description ||
                "Semua tontonan, bacaan, dan galeri favoritmu dalam satu tempat yang rapi."}
            </p>
          </motion.div>
        </AnimatePresence>

        <div className="mt-5 flex flex-wrap items-center gap-2.5 pointer-events-auto">
          <button
            onClick={() => onPlay(current)}
            className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-white text-[#111] font-bold text-sm hover:bg-gray-100 active:scale-95 transition-all shadow-lg cursor-pointer"
          >
            <Play size={17} className="fill-current" />
            {current ? "Putar sekarang" : "Mulai menonton"}
          </button>
          {current && (
            <FavoriteButton
              item={{
                id: current.id || current.slug,
                link: `/hentaiplay/video/${encodeURIComponent(current.slug)}`,
                title: current.title,
                cover_url: current.cover_url,
                type: "Hentai",
                source: "HentaiPlay",
              }}
              variant="banner"
              showText={true}
            />
          )}
          <button
            onClick={onBrowse}
            className="hidden sm:inline-flex items-center gap-2 h-11 px-5 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md text-white font-semibold text-sm active:scale-95 transition-all cursor-pointer"
          >
            Jelajahi katalog
          </button>
        </div>
      </div>

      {/* Indikator & navigasi slide */}
      {slides.length > 1 && (
        <div className="absolute z-20 right-5 bottom-5 sm:right-8 sm:bottom-8 flex items-center gap-2">
          <button
            onClick={() => go(-1)}
            className="hidden sm:flex w-9 h-9 rounded-full items-center justify-center bg-white/10 hover:bg-white/20 backdrop-blur-md text-white transition-colors cursor-pointer"
            aria-label="Sebelumnya"
          >
            <ChevronLeft size={18} />
          </button>
          <div className="flex items-center gap-1.5 px-2.5 py-2 rounded-full bg-black/30 backdrop-blur-md">
            {slides.map((s, i) => (
              <button
                key={s.slug || i}
                onClick={() => setIndex(i)}
                aria-label={`Slide ${i + 1}`}
                className="relative h-1.5 rounded-full overflow-hidden bg-white/25 transition-all duration-300 cursor-pointer"
                style={{ width: i === index ? 22 : 6 }}
              >
                {i === index && (
                  <motion.span
                    key={`${index}-${paused}`}
                    className="absolute inset-0 bg-white origin-left"
                    initial={{ scaleX: paused ? 1 : 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: paused ? 0 : 6.5, ease: "linear" }}
                  />
                )}
              </button>
            ))}
          </div>
          <button
            onClick={() => go(1)}
            className="hidden sm:flex w-9 h-9 rounded-full items-center justify-center bg-white/10 hover:bg-white/20 backdrop-blur-md text-white transition-colors cursor-pointer"
            aria-label="Berikutnya"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </div>
  );
};

const fadeUp = {
  hidden: { opacity: 0, y: 14 },
  show: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.04, duration: 0.4, ease: [0.22, 1, 0.36, 1] },
  }),
};

export default function Home({ onOpenSearch }) {
  const navigate = useNavigate();
  const { isUnlocked } = useVault();

  const [hentaiPlayVideos, setHentaiPlayVideos] = useState([]);
  const [porn3dxItems, setPorn3dxItems] = useState([]);
  const [doujinList, setDoujinList] = useState([]);
  const [telegramPhotos, setTelegramPhotos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadShowcaseData() {
      setLoading(true);
      try {
        const [hpRes, p3dxRes, doujinRes, teleRes] = await Promise.allSettled([
          getHentaiPlayList(1),
          getPorn3dxList(1),
          getDoujinList(1),
          isUnlocked ? axios.get("/api/personal/photos") : Promise.resolve(null),
        ]);

        if (!isMounted) return;

        if (hpRes.status === "fulfilled" && hpRes.value?.videos) {
          setHentaiPlayVideos(filterBlockedItems(hpRes.value.videos));
        }

        if (p3dxRes.status === "fulfilled") {
          const rawList = Array.isArray(p3dxRes.value) ? p3dxRes.value : p3dxRes.value?.items || [];
          setPorn3dxItems(filterBlockedItems(rawList));
        }

        if (doujinRes.status === "fulfilled") {
          const rawDList =
            doujinRes.value?.data || (Array.isArray(doujinRes.value) ? doujinRes.value : []);
          setDoujinList(filterBlockedItems(rawDList));
        }

        if (teleRes.status === "fulfilled" && teleRes.value?.data?.success) {
          setTelegramPhotos(teleRes.value.data.data.slice(0, 10));
        }
      } catch (err) {
        console.error("Gagal memuat data showcase:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadShowcaseData();
    return () => {
      isMounted = false;
    };
  }, [isUnlocked]);

  const playItem = (item) => {
    if (item?.slug) navigate(`/hentaiplay/video/${encodeURIComponent(item.slug)}`);
    else navigate("/hentaiplay");
  };

  return (
    <div className="min-h-screen text-white pb-28">
      {/* ── 1. Header sapaan + pencarian ─────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-5 md:pt-10">
        <motion.div
          initial="hidden"
          animate="show"
          variants={fadeUp}
          className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-5 md:mb-7"
        >
          <div>
            <p className="text-sm text-gray-500 font-medium">{greeting()} 👋</p>
            <h1 className="section-title text-2xl sm:text-3xl mt-0.5">Mau nonton apa hari ini?</h1>
          </div>
          <button
            onClick={onOpenSearch}
            className="group w-full md:w-80 flex items-center gap-3 h-11 px-4 rounded-2xl glass-input hover:border-accent/40 text-gray-400 hover:text-white transition-colors cursor-pointer text-left"
          >
            <Search size={17} className="text-gray-500 group-hover:text-accent-soft transition-colors" />
            <span className="text-sm flex-1">Cari judul, tag, kreator…</span>
            <kbd className="hidden md:inline-flex items-center gap-0.5 text-[10px] bg-white/[0.05] border border-white/[0.08] px-1.5 py-0.5 rounded-md text-gray-500 font-mono">
              <Command size={10} />K
            </kbd>
          </button>
        </motion.div>

        {/* ── 2. Hero spotlight ──────────────────────────────────────── */}
        <motion.div initial="hidden" animate="show" custom={1} variants={fadeUp}>
          <HeroSpotlight
            items={hentaiPlayVideos}
            loading={loading}
            onPlay={playItem}
            onBrowse={() => navigate("/hentaiplay")}
          />
        </motion.div>

        {/* ── 3. Akses cepat ─────────────────────────────────────────── */}
        <section className="mt-8 sm:mt-10 mb-10 sm:mb-14">
          <div className="flex items-end justify-between mb-4">
            <div>
              <h2 className="section-title text-[17px] sm:text-xl">Akses cepat</h2>
              <p className="text-xs text-gray-500">Langsung ke platform favoritmu</p>
            </div>
          </div>
          <div className="grid grid-cols-4 lg:grid-cols-8 gap-2.5 sm:gap-3">
            {QUICK_LINKS.map((q, i) => {
              const Icon = q.icon;
              return (
                <motion.div key={q.path} initial="hidden" animate="show" custom={i + 2} variants={fadeUp}>
                  <Link
                    to={q.path}
                    className="group flex flex-col items-center sm:items-start gap-2 sm:gap-3 p-2.5 sm:p-4 rounded-2xl glass-card hover:-translate-y-0.5 active:scale-95 h-full"
                  >
                    <span
                      className={`w-11 h-11 sm:w-10 sm:h-10 rounded-[14px] flex items-center justify-center text-white bg-gradient-to-br ${q.tint} shadow-soft transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6`}
                    >
                      <Icon size={19} />
                    </span>
                    <span className="min-w-0 text-center sm:text-left">
                      <span className="block text-[11.5px] sm:text-sm font-semibold text-gray-200 group-hover:text-white truncate">
                        {q.name}
                      </span>
                      <span className="hidden sm:block text-[11px] text-gray-500 truncate">{q.sub}</span>
                    </span>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </section>
      </div>

      {/* ── 4. Carousels ─────────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto">
        <MediaCarousel
          title="Trending sekarang"
          subtitle="Anime terbaru dari HentaiPlay"
          icon={Flame}
          viewAllLink="/hentaiplay"
        >
          {loading ? (
            Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)
          ) : hentaiPlayVideos.length > 0 ? (
            hentaiPlayVideos.slice(0, 14).map((item) => (
              <MediaCard
                key={item.slug}
                onClick={() => playItem(item)}
                image={item.cover_url || item.thumbnail}
                title={item.title}
                badge={item.categories?.[0]}
                duration={item.duration}
                favItem={{
                  id: item.id || item.slug,
                  link: `/hentaiplay/video/${encodeURIComponent(item.slug)}`,
                  title: item.title,
                  cover_url: item.cover_url || item.thumbnail,
                  type: "Hentai",
                  source: "HentaiPlay",
                }}
              />
            ))
          ) : (
            <EmptyRow
              icon={Film}
              title="Belum ada data"
              desc="Server HentaiPlay sedang disinkronkan. Coba lagi sebentar."
              to="/hentaiplay"
              cta="Buka HentaiPlay"
            />
          )}
        </MediaCarousel>

        <MediaCarousel
          title="Animasi 3D pilihan"
          subtitle="Render & video dari Porn3dx"
          icon={Box}
          viewAllLink="/porn3dx"
        >
          {loading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <SkeletonCard key={i} w="w-48 sm:w-56" aspect="aspect-[4/3]" />
            ))
          ) : porn3dxItems.length > 0 ? (
            porn3dxItems.slice(0, 14).map((item, i) => (
              <MediaCard
                key={item.id || i}
                onClick={() => navigate(`/porn3dx/${encodeURIComponent(item.slug)}`)}
                image={item.cover_url}
                title={item.title}
                badge={item.type === "video" ? "Video 3D" : "Render 3D"}
                duration={item.duration}
                widthClass="w-48 sm:w-56"
                aspectClass="aspect-[4/3]"
                favItem={{
                  id: item.id || item.slug,
                  link: `/porn3dx/${encodeURIComponent(item.slug)}`,
                  title: item.title,
                  cover_url: item.cover_url,
                  type: "3D Porn",
                  source: "Porn3dx",
                }}
              />
            ))
          ) : (
            <EmptyRow
              icon={Video}
              title="Animasi 3D"
              desc="Kunjungi katalog Porn3dx atau Rule34 untuk ribuan video animasi 3D."
              to="/porn3dx"
              cta="Buka katalog 3D"
            />
          )}
        </MediaCarousel>

        <MediaCarousel
          title="Manga & doujin populer"
          subtitle="Update terbaru Doujin Desu"
          icon={Book}
          viewAllLink="/doujin"
        >
          {loading ? (
            Array.from({ length: 7 }).map((_, i) => (
              <SkeletonCard key={i} w="w-36 sm:w-44" aspect="aspect-[3/4]" />
            ))
          ) : doujinList.length > 0 ? (
            doujinList.slice(0, 14).map((item) => (
              <MediaCard
                key={item.slug}
                onClick={() => navigate(`/doujin/${encodeURIComponent(item.slug)}`)}
                image={item.cover_url || item.thumbnail}
                title={item.title}
                badge={item.score ? `★ ${item.score}` : item.type}
                widthClass="w-36 sm:w-44"
                aspectClass="aspect-[3/4]"
                favItem={{
                  id: item.slug,
                  link: `/doujin/${encodeURIComponent(item.slug)}`,
                  title: item.title,
                  cover_url: item.cover_url || item.thumbnail,
                  type: "Doujin",
                  source: "Doujin Desu",
                }}
              />
            ))
          ) : (
            <EmptyRow
              icon={Book}
              title="Doujinshi & manga"
              desc="Jelajahi koleksi Doujin Desu dan Nhentai secara langsung."
              to="/doujin"
              cta="Buka Doujin Desu"
            />
          )}
        </MediaCarousel>

        {isUnlocked && telegramPhotos.length > 0 && (
          <MediaCarousel
            title="Vault foto pribadi"
            subtitle="Tersinkron dari Telegram"
            icon={Camera}
            viewAllLink="/personal-photo"
          >
            {telegramPhotos.map((photo) => (
              <MediaCard
                key={photo.id}
                onClick={() => navigate("/personal-photo")}
                image={photo.proxyUrl || photo.url}
                title={photo.caption || "Foto tersimpan"}
                widthClass="w-36 sm:w-44"
                aspectClass="aspect-[3/4]"
              />
            ))}
          </MediaCarousel>
        )}
      </div>

      {/* ── 5. Koleksi pribadi ───────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8">
        <div className="grid sm:grid-cols-2 gap-3">
          <Link
            to="/favorites"
            className="group flex items-center gap-4 p-4 rounded-2xl glass-card hover:-translate-y-0.5"
          >
            <span className="w-11 h-11 rounded-xl bg-accent/10 text-accent-soft flex items-center justify-center shrink-0">
              <Heart size={20} />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-semibold text-white">Favorit saya</span>
              <span className="block text-xs text-gray-500 truncate">Semua yang kamu simpan, di satu tempat</span>
            </span>
            <ChevronRight size={18} className="text-gray-500 group-hover:text-accent-soft group-hover:translate-x-0.5 transition-all" />
          </Link>
          <Link
            to="/personal"
            className="group flex items-center gap-4 p-4 rounded-2xl glass-card hover:-translate-y-0.5"
          >
            <span className="w-11 h-11 rounded-xl bg-accent/10 text-accent-soft flex items-center justify-center shrink-0">
              <Lock size={20} />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-semibold text-white">
                {isUnlocked ? "Vault pribadi" : "Vault pribadi terkunci"}
              </span>
              <span className="block text-xs text-gray-500 truncate">
                {isUnlocked ? "Video Drive & foto Telegram milikmu" : "Masukkan PIN untuk membuka koleksi pribadi"}
              </span>
            </span>
            <ChevronRight size={18} className="text-gray-500 group-hover:text-accent-soft group-hover:translate-x-0.5 transition-all" />
          </Link>
        </div>
      </div>
    </div>
  );
}
