import React, { useState, useEffect, useMemo } from "react";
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
  Lock,
  Unlock,
  Clapperboard,
  CirclePlay,
  Shirt,
  Tv,
  Heart,
  ArrowUpRight,
  Shuffle,
  Images,
  LayoutGrid,
  Sparkles,
  History,
  Trash2,
} from "lucide-react";
import axios from "axios";
import FavoriteButton from "../components/FavoriteButton";
import MediaCard from "../components/ui/MediaCard";
import { MediaSkeletonGrid } from "../components/ui/CatalogKit";
import { useVault } from "../context/VaultContext";
import { useFavorites } from "../hooks/useFavorites";
import { useWatchHistory } from "../hooks/useWatchHistory";

// Services
import { getHentaiPlayList } from "../services/hentaiPlayService";
import { getPorn3dxList } from "../services/porn3dxService";
import { getOreno3dList } from "../services/oreno3dService";
import { getDoujinList } from "../services/doujinService";
import { filterBlockedItems } from "../utils/contentFilter";

const DEFAULT_HERO_BG =
  "https://images.unsplash.com/photo-1578632767115-351597cf2477?q=80&w=1920&auto=format&fit=crop";

const PORTAL_TILES = [
  { name: "Javtiful", sub: "JAV HD Preview", path: "/javtiful", icon: Clapperboard, tint: "from-amber-500 to-orange-600", group: "video" },
  { name: "Jav.Guru", sub: "Streaming Multi-Server", path: "/hanimetv", icon: Tv, tint: "from-cyan-500 to-sky-600", group: "video" },
  { name: "HentaiPlay", sub: "Anime Sub Indo", path: "/hentaiplay", icon: CirclePlay, tint: "from-fuchsia-500 to-purple-600", group: "video" },
  { name: "Oreno3D", sub: "3D MMD & Iwara", path: "/oreno3d", icon: Sparkles, tint: "from-teal-500 to-violet-600", group: "video" },
  { name: "Doujin Desu", sub: "Manga & Manhwa ID", path: "/doujin", icon: Book, tint: "from-amber-500 to-rose-500", group: "manga" },
  { name: "Nhentai", sub: "Doujinshi Lengkap", path: "/nhentai", icon: BookOpen, tint: "from-purple-500 to-violet-600", group: "manga" },
  { name: "Cosplay Tele", sub: "Photo Pack HD", path: "/cosplay", icon: Shirt, tint: "from-indigo-500 to-violet-600", group: "photo" },
  { name: "Realbooru & R34", sub: "Galeri & Booru Tag", path: "/rule34", icon: Images, tint: "from-emerald-500 to-teal-600", group: "photo" },
];

const HOME_TABS = [
  { id: "all", label: "Semua Konten", icon: LayoutGrid },
  { id: "video", label: "Video (Landscape)", icon: Film },
  { id: "manga", label: "Manga (Portrait)", icon: BookOpen },
  { id: "photo", label: "Foto Pribadi", icon: Camera },
];

const SectionHeading = ({ icon: Icon, title, subtitle, to, linkLabel = "Lihat semua" }) => (
  <div className="flex items-end justify-between gap-3 mb-4 sm:mb-5">
    <div className="flex items-center gap-3 min-w-0">
      {Icon && (
        <span className="w-10 h-10 rounded-2xl bg-accent/12 border border-accent/20 text-accent-soft flex items-center justify-center shrink-0">
          <Icon size={18} />
        </span>
      )}
      <div className="min-w-0">
        <h2 className="section-title text-lg sm:text-xl truncate">{title}</h2>
        {subtitle && <p className="text-xs text-gray-500 truncate mt-0.5">{subtitle}</p>}
      </div>
    </div>

    {to && (
      <Link
        to={to}
        className="group inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface-50 hover:bg-surface-200 border border-white/[0.07] text-xs font-semibold text-gray-300 hover:text-accent-soft transition-all shrink-0"
      >
        <span>{linkLabel}</span>
        <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
      </Link>
    )}
  </div>
);

const EmptySection = ({ icon: Icon, title, desc, to, cta }) => (
  <div className="rounded-3xl bg-surface-50 border border-white/[0.07] p-8 text-center max-w-md mx-auto">
    <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-accent/12 text-accent-soft flex items-center justify-center">
      <Icon size={22} />
    </div>
    <h3 className="text-sm font-bold text-white">{title}</h3>
    <p className="text-xs text-gray-400 mt-1 mb-4">{desc}</p>
    {to && (
      <Link to={to} className="btn-primary text-xs py-2 px-4">
        {cta} <ArrowUpRight size={14} />
      </Link>
    )}
  </div>
);

const HeroSpotlight = ({ items, loading, onPlay }) => {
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
    return <div className="skeleton rounded-3xl h-[320px] sm:h-[360px] lg:h-full min-h-[320px]" />;
  }

  const bg = current?.cover_url || current?.thumbnail || DEFAULT_HERO_BG;

  return (
    <div
      className="theme-dark relative rounded-3xl overflow-hidden h-[320px] sm:h-[360px] lg:h-full min-h-[320px] bg-[#0a0a0f] ring-1 ring-white/[0.08] shadow-lift"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <AnimatePresence initial={false} mode="popLayout">
        <motion.img
          key={bg}
          src={bg}
          alt=""
          initial={{ opacity: 0, scale: 1.05 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 w-full h-full object-cover"
          draggable={false}
        />
      </AnimatePresence>

      <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0f] via-[#0a0a0f]/60 to-[#0a0a0f]/15" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0f]/90 via-[#0a0a0f]/35 to-transparent" />

      {/* Touch swipe area */}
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

      <div className="relative z-10 h-full flex flex-col justify-end p-5 sm:p-7 lg:p-8 pointer-events-none">
        <AnimatePresence mode="wait">
          <motion.div
            key={current?.slug || "welcome"}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-xl"
          >
            <div className="flex flex-wrap items-center gap-2 mb-2.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-bold uppercase tracking-wider bg-violet-500/25 border border-violet-400/30 backdrop-blur-md text-violet-200">
                <Flame size={12} /> Sorotan Utama
              </span>
              {current?.categories?.[0] && (
                <span className="px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-white/12 backdrop-blur-md text-gray-200">
                  {current.categories[0]}
                </span>
              )}
              {current?.duration && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-white/12 backdrop-blur-md text-gray-200">
                  <Clock size={11} /> {current.duration}
                </span>
              )}
            </div>

            <h1 className="font-display font-extrabold text-white tracking-tight leading-[1.12] text-2xl sm:text-3xl lg:text-4xl line-clamp-2">
              {current?.title || "Jelajahi Koleksi Media Modern"}
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-gray-300 max-w-lg line-clamp-2 leading-relaxed">
              {current?.description ||
                "Video HD landscape, pustaka manga portrait, dan koleksi foto pribadi dalam satu dashboard responsif."}
            </p>
          </motion.div>
        </AnimatePresence>

        <div className="mt-4 sm:mt-5 flex flex-wrap items-center gap-2.5 pointer-events-auto">
          <button
            type="button"
            onClick={() => onPlay(current)}
            className="inline-flex items-center gap-2 h-10 sm:h-11 px-5 sm:px-6 rounded-full bg-white text-[#111] font-bold text-xs sm:text-sm hover:bg-gray-100 active:scale-95 transition-all shadow-lg cursor-pointer"
          >
            <Play size={16} className="fill-current" />
            <span>{current ? "Putar Sekarang" : "Mulai Menonton"}</span>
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
        </div>
      </div>

      {slides.length > 1 && (
        <div className="absolute z-20 right-4 bottom-4 sm:right-6 sm:bottom-6 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => go(-1)}
            className="hidden sm:flex w-8 h-8 rounded-full items-center justify-center bg-white/12 hover:bg-white/22 backdrop-blur-md text-white transition-colors cursor-pointer"
            aria-label="Sebelumnya"
          >
            <ChevronLeft size={16} />
          </button>
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/35 backdrop-blur-md">
            {slides.map((s, i) => (
              <button
                key={s.slug || i}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Slide ${i + 1}`}
                className="relative h-1.5 rounded-full overflow-hidden bg-white/25 transition-all duration-300 cursor-pointer"
                style={{ width: i === index ? 20 : 6 }}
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
            type="button"
            onClick={() => go(1)}
            className="hidden sm:flex w-8 h-8 rounded-full items-center justify-center bg-white/12 hover:bg-white/22 backdrop-blur-md text-white transition-colors cursor-pointer"
            aria-label="Berikutnya"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
};

export default function Home() {
  const navigate = useNavigate();
  const { isUnlocked } = useVault();
  const { favorites } = useFavorites();
  const { history, removeHistory, clearHistory } = useWatchHistory();

  const [activeTab, setActiveTab] = useState("all");
  const [hentaiPlayVideos, setHentaiPlayVideos] = useState([]);
  const [oreno3dVideos, setOreno3dVideos] = useState([]);
  const [porn3dxItems, setPorn3dxItems] = useState([]);
  const [doujinList, setDoujinList] = useState([]);
  const [telegramPhotos, setTelegramPhotos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadShowcaseData() {
      setLoading(true);
      try {
        const [hpRes, orenoRes, p3dxRes, doujinRes, teleRes] = await Promise.allSettled([
          getHentaiPlayList(1),
          getOreno3dList({ page: 1, sort: "hot" }),
          getPorn3dxList(1),
          getDoujinList(1),
          isUnlocked ? axios.get("/api/personal/photos") : Promise.resolve(null),
        ]);

        if (!isMounted) return;

        if (hpRes.status === "fulfilled" && hpRes.value?.videos) {
          setHentaiPlayVideos(filterBlockedItems(hpRes.value.videos));
        }

        if (orenoRes.status === "fulfilled" && Array.isArray(orenoRes.value?.videos)) {
          setOreno3dVideos(filterBlockedItems(orenoRes.value.videos));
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
          setTelegramPhotos(teleRes.value.data.data.slice(0, 12));
        } else if (!isUnlocked) {
          setTelegramPhotos([]);
        }
      } catch (err) {
        console.error("Gagal memuat data beranda:", err);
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

  // Gabungkan pool untuk tombol "Acak Konten"
  const handleSurpriseMe = () => {
    const candidates = [
      ...hentaiPlayVideos.map((v) => `/hentaiplay/video/${encodeURIComponent(v.slug)}`),
      ...oreno3dVideos.map((o) => `/oreno3d/${encodeURIComponent(o.id)}`),
      ...porn3dxItems.map((p) => `/porn3dx/${encodeURIComponent(p.slug)}`),
      ...doujinList.map((d) => `/doujin/${encodeURIComponent(d.slug)}`),
    ].filter(Boolean);

    if (candidates.length > 0) {
      const target = candidates[Math.floor(Math.random() * candidates.length)];
      navigate(target);
    } else {
      navigate("/reels");
    }
  };

  // Feed Foto Pribadi: hanya tampilkan foto dari Vault jika sudah terbuka
  const personalPhotoFeed = useMemo(() => {
    if (!isUnlocked || telegramPhotos.length === 0) return [];
    return telegramPhotos.slice(0, 12).map((p) => ({
      key: `tele-${p.id}`,
      to: "/personal-photo",
      image: p.proxyUrl || p.url,
      title: p.caption || "Foto Vault Telegram",
      badge: "Vault Pribadi",
      metaLeft: "Foto Pribadi",
    }));
  }, [isUnlocked, telegramPhotos]);

  const showVideo = activeTab === "all" || activeTab === "video";
  const showManga = activeTab === "all" || activeTab === "manga";
  const showPhoto = activeTab === "all" || activeTab === "photo";

  const visiblePortals =
    activeTab === "all" ? PORTAL_TILES : PORTAL_TILES.filter((p) => p.group === activeTab);

  return (
    <div className="min-h-screen text-white pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 md:pt-7 space-y-10 sm:space-y-12">
        {/* ── 1. Bento Spotlight & Quick Action Tiles ─────────────────── */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8">
            <HeroSpotlight items={hentaiPlayVideos} loading={loading} onPlay={playItem} />
          </div>

          <div className="lg:col-span-4 grid grid-cols-2 gap-3.5">
            {/* Tile 1: Reels Vertical Swipe */}
            <Link
              to="/reels"
              className="theme-dark col-span-2 sm:col-span-1 lg:col-span-2 group relative overflow-hidden rounded-3xl p-5 bg-gradient-to-br from-violet-600 via-indigo-600 to-purple-700 text-[#fff] shadow-accent flex flex-col justify-between min-h-[132px] transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
            >
              <div className="flex items-center justify-between">
                <span className="w-10 h-10 rounded-2xl bg-white/18 backdrop-blur-md flex items-center justify-center">
                  <Flame size={20} className="fill-white/25" />
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/25 backdrop-blur-md">
                  Mode Vertikal
                </span>
              </div>
              <div className="mt-3">
                <h2 className="font-display font-extrabold text-base sm:text-lg leading-tight">
                  ApiCos Reels
                </h2>
                <p className="text-xs text-white/80 mt-0.5">
                  Swipe video pendek acak tanpa batas &rarr;
                </p>
              </div>
            </Link>

            {/* Tile 2: Acak Konten */}
            <button
              type="button"
              onClick={handleSurpriseMe}
              className="media-card group p-4 rounded-3xl text-left flex flex-col justify-between min-h-[124px] cursor-pointer active:scale-[0.98]"
            >
              <span className="w-10 h-10 rounded-2xl bg-accent/14 text-accent-soft flex items-center justify-center group-hover:rotate-12 transition-transform">
                <Shuffle size={18} />
              </span>
              <div className="mt-3">
                <span className="block font-display font-bold text-sm text-white">
                  Acak Konten
                </span>
                <span className="block text-[11px] text-gray-500 mt-0.5">
                  Pilihkan tontonan/bacaan
                </span>
              </div>
            </button>

            {/* Tile 3: Favorit & Vault */}
            <div className="flex flex-col gap-3.5">
              <Link
                to="/favorites"
                className="media-card flex-1 px-4 py-3 rounded-2xl flex items-center justify-between gap-2 group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center shrink-0">
                    <Heart size={15} />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-xs font-bold text-white truncate">Favorit</span>
                    <span className="block text-[10.5px] text-gray-500 truncate">
                      {favorites?.length || 0} tersimpan
                    </span>
                  </div>
                </div>
                <ChevronRight size={15} className="text-gray-500 group-hover:text-accent-soft shrink-0" />
              </Link>

              <Link
                to="/personal"
                className="media-card flex-1 px-4 py-3 rounded-2xl flex items-center justify-between gap-2 group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-accent/14 text-accent-soft flex items-center justify-center shrink-0">
                    {isUnlocked ? <Unlock size={15} /> : <Lock size={15} />}
                  </span>
                  <div className="min-w-0">
                    <span className="block text-xs font-bold text-white truncate">Vault</span>
                    <span className="block text-[10.5px] text-gray-500 truncate">
                      {isUnlocked ? "Terbuka" : "Terkunci"}
                    </span>
                  </div>
                </div>
                <ChevronRight size={15} className="text-gray-500 group-hover:text-accent-soft shrink-0" />
              </Link>
            </div>
          </div>
        </section>

        {/* ── 2. Format Filter Tabs + Rounded Portal Cards ────────────── */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 sm:pb-0">
              {HOME_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`chip ${active ? "chip-active" : ""}`}
                  >
                    <Icon size={13} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 sm:gap-3">
            {visiblePortals.map((portal) => {
              const Icon = portal.icon;
              return (
                <Link
                  key={portal.path}
                  to={portal.path}
                  className="media-card group p-3.5 rounded-2xl flex flex-col justify-between gap-2.5 active:scale-[0.97]"
                >
                  <span
                    className={`w-10 h-10 rounded-xl flex items-center justify-center text-[#fff] bg-gradient-to-br ${portal.tint} shadow-soft group-hover:scale-105 transition-transform`}
                  >
                    <Icon size={18} />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-xs sm:text-[13px] font-bold text-white truncate group-hover:text-accent-soft transition-colors">
                      {portal.name}
                    </h3>
                    <p className="text-[10.5px] text-gray-500 truncate mt-0.5">{portal.sub}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* ── 3. VIDEO CATALOG PREVIEW (Landscape 16:9 Cards) ─────────── */}
        {history.length > 0 && activeTab === "all" && (
          <section>
            <div className="flex items-end justify-between gap-3 mb-4 sm:mb-5">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-2xl bg-accent/12 border border-accent/20 text-accent-soft flex items-center justify-center shrink-0">
                  <History size={18} />
                </span>
                <div className="min-w-0">
                  <h2 className="section-title text-lg sm:text-xl truncate">
                    Lanjutkan Menonton &amp; Membaca
                  </h2>
                  <p className="text-xs text-gray-500 truncate mt-0.5">
                    Riwayat terakhir yang kamu buka lintas menu
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={clearHistory}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-50 hover:bg-rose-500/15 border border-white/[0.07] hover:border-rose-500/30 text-xs font-semibold text-gray-400 hover:text-rose-300 transition-all shrink-0 cursor-pointer"
              >
                <Trash2 size={13} />
                <span>Hapus</span>
              </button>
            </div>

            <div className="flex gap-3 overflow-x-auto scrollbar-none pb-2">
              {history.slice(0, 12).map((item) => (
                <div
                  key={item.id}
                  className="relative group w-[220px] sm:w-[240px] shrink-0"
                >
                  <MediaCard
                    variant="video"
                    to={item.link}
                    image={item.cover_url}
                    title={item.title}
                    badge={item.type || "Riwayat"}
                    metaLeft={item.source || "ApiCos"}
                    metaRight={new Date(item.visitedAt).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "short",
                    })}
                  />
                  <button
                    type="button"
                    aria-label={`Hapus ${item.title} dari riwayat`}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      removeHistory(item.id);
                    }}
                    className="absolute top-2 right-2 z-20 p-1.5 rounded-lg bg-black/70 hover:bg-rose-600 text-white opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-all cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {showVideo && (
          <section>
            <SectionHeading
              icon={Film}
              title="Video Trending (Landscape)"
              subtitle="Episode anime & video pilihan resolusi HD"
              to="/hentaiplay"
              linkLabel="Katalog HentaiPlay"
            />
            {loading ? (
              <MediaSkeletonGrid variant="video" count={8} />
            ) : hentaiPlayVideos.length > 0 ? (
              <div className="video-grid">
                {hentaiPlayVideos.slice(0, 8).map((item) => (
                  <MediaCard
                    key={item.slug}
                    variant="video"
                    to={`/hentaiplay/video/${encodeURIComponent(item.slug)}`}
                    image={item.cover_url || item.thumbnail}
                    title={item.title}
                    badge={item.categories?.[0] || "HD"}
                    duration={item.duration}
                    metaLeft="HentaiPlay"
                    metaRight="1080p"
                    favItem={{
                      id: item.id || item.slug,
                      link: `/hentaiplay/video/${encodeURIComponent(item.slug)}`,
                      title: item.title,
                      cover_url: item.cover_url || item.thumbnail,
                      type: "Hentai",
                      source: "HentaiPlay",
                    }}
                  />
                ))}
              </div>
            ) : (
              <EmptySection
                icon={Film}
                title="Memuat Server Video"
                desc="Buka katalog HentaiPlay atau Javtiful untuk menjelajahi ribuan video HD."
                to="/javtiful"
                cta="Buka Javtiful"
              />
            )}
          </section>
        )}

        {/* ── 4. 3D MMD & ANIMATION PREVIEW (Oreno3D / Porn3dx) ────────── */}
        {showVideo && (
          <section>
            <SectionHeading
              icon={Sparkles}
              title="Animasi 3D &amp; MMD (Oreno3D)"
              subtitle="Video 3D MMD populer &amp; animasi komunitas terbaru"
              to="/oreno3d"
              linkLabel="Katalog Oreno3D"
            />
            {loading ? (
              <MediaSkeletonGrid variant="video" count={8} />
            ) : oreno3dVideos.length > 0 ? (
              <div className="video-grid">
                {oreno3dVideos.slice(0, 8).map((item) => (
                  <MediaCard
                    key={item.id}
                    variant="video"
                    to={`/oreno3d/${encodeURIComponent(item.id)}`}
                    image={item.thumbnail}
                    title={item.title}
                    badge={item.tags?.[0] || "3D MMD"}
                    views={item.views}
                    score={item.likes && item.likes !== "0" ? item.likes : undefined}
                    metaLeft={item.author || "Oreno3D"}
                    metaRight="3D MMD"
                    favItem={{
                      id: `oreno3d-${item.id}`,
                      link: `/oreno3d/${encodeURIComponent(item.id)}`,
                      title: item.title,
                      cover_url: item.thumbnail,
                      type: "3D Video",
                      source: "Oreno3D",
                    }}
                  />
                ))}
              </div>
            ) : porn3dxItems.length > 0 ? (
              <div className="video-grid">
                {porn3dxItems.slice(0, 8).map((item, i) => (
                  <MediaCard
                    key={item.id || item.slug || i}
                    variant="video"
                    to={`/porn3dx/${encodeURIComponent(item.slug)}`}
                    image={item.cover_url}
                    title={item.title}
                    badge={item.type === "video" ? "3D Video" : "3D Render"}
                    duration={item.duration}
                    views={item.views}
                    metaLeft="Porn3dx Studio"
                    favItem={{
                      id: item.id || item.slug,
                      link: `/porn3dx/${encodeURIComponent(item.slug)}`,
                      title: item.title,
                      cover_url: item.cover_url,
                      type: "3D Porn",
                      source: "Porn3dx",
                    }}
                  />
                ))}
              </div>
            ) : (
              <EmptySection
                icon={Sparkles}
                title="Studio Animasi 3D"
                desc="Jelajahi ribuan animasi 3D MMD di Oreno3D dan Porn3dx."
                to="/oreno3d"
                cta="Buka Oreno3D"
              />
            )}
          </section>
        )}

        {/* ── 5. MANGA & DOUJIN PREVIEW (Portrait 2:3 Cards) ──────────── */}
        {showManga && (
          <section>
            <SectionHeading
              icon={BookOpen}
              title="Manga & Doujinshi (Portrait)"
              subtitle="Update komik terbaru dari Doujin Desu"
              to="/doujin"
              linkLabel="Katalog Doujin"
            />
            {loading ? (
              <MediaSkeletonGrid variant="manga" count={12} />
            ) : doujinList.length > 0 ? (
              <div className="manga-grid">
                {doujinList.slice(0, 12).map((item) => (
                  <MediaCard
                    key={item.slug}
                    variant="manga"
                    to={`/doujin/${encodeURIComponent(item.slug)}`}
                    image={item.cover_url || item.thumbnail}
                    title={item.title}
                    badge={item.type || "Doujin"}
                    score={item.score}
                    metaLeft={item.status || "Doujin Desu"}
                    favItem={{
                      id: item.slug,
                      link: `/doujin/${encodeURIComponent(item.slug)}`,
                      title: item.title,
                      cover_url: item.cover_url || item.thumbnail,
                      type: "Doujin",
                      source: "Doujin Desu",
                    }}
                  />
                ))}
              </div>
            ) : (
              <EmptySection
                icon={Book}
                title="Pustaka Manga & Doujin"
                desc="Baca koleksi manga & manhwa lengkap di Doujin Desu atau Nhentai."
                to="/doujin"
                cta="Buka Doujin Desu"
              />
            )}
          </section>
        )}

        {/* ── 6. PERSONAL PHOTO VAULT (Responsive Masonry Grid) ─────────── */}
        {showPhoto && (
          <section>
            <SectionHeading
              icon={Camera}
              title="Foto Pribadi"
              subtitle="Koleksi foto pribadi dari Vault kamu"
              to="/personal-photo"
              linkLabel="Buka Foto Pribadi"
            />
            {loading ? (
              <MediaSkeletonGrid variant="masonry" count={8} />
            ) : !isUnlocked ? (
              <EmptySection
                icon={Lock}
                title="Vault Foto Pribadi Terkunci"
                desc="Buka kunci Vault untuk melihat koleksi foto pribadi kamu langsung di beranda."
                to="/personal-photo"
                cta="Buka Foto Pribadi"
              />
            ) : personalPhotoFeed.length > 0 ? (
              <div className="masonry-grid">
                {personalPhotoFeed.map((item) => (
                  <MediaCard
                    key={item.key}
                    variant="photo"
                    masonry={true}
                    to={item.to}
                    image={item.image}
                    title={item.title}
                    badge={item.badge}
                    metaLeft={item.metaLeft}
                  />
                ))}
              </div>
            ) : (
              <EmptySection
                icon={Camera}
                title="Belum Ada Foto Pribadi"
                desc="Kirim foto ke Vault Telegram untuk menampilkannya langsung di beranda."
                to="/personal-photo"
                cta="Kelola Foto Pribadi"
              />
            )}
          </section>
        )}
      </div>
    </div>
  );
}
