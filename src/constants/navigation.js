import {
  Home,
  Heart,
  Film,
  Camera,
  Flame,
  Clapperboard,
  Tv,
  CirclePlay,
  Box,
  Video,
  BookOpen,
  Book,
  Image,
  Images,
  Users,
  Shirt,
  Sparkles,
  MonitorPlay,
  Cloud,
  Activity,
  Settings,
} from "lucide-react";

export const NAV_CATEGORIES = [
  {
    id: "collection",
    title: "Koleksi Saya",
    items: [
      {
        name: "Favorit",
        path: "/favorites",
        icon: Heart,
        desc: "Tersimpan lintas platform",
        accent: "from-rose-500 to-pink-600",
      },
      {
        name: "Video Pribadi",
        path: "/personal",
        icon: Film,
        desc: "Koleksi Drive terenkripsi",
        private: true,
        accent: "from-violet-500 to-indigo-600",
      },
      {
        name: "Foto Pribadi",
        path: "/personal-photo",
        icon: Camera,
        desc: "Arsip foto Telegram",
        private: true,
        accent: "from-indigo-500 to-blue-600",
      },
      {
        name: "Status Server",
        path: "/status",
        icon: Activity,
        desc: "Cek koneksi sumber & cache",
        accent: "from-emerald-500 to-teal-600",
      },
      {
        name: "Pengaturan",
        path: "/settings",
        icon: Settings,
        desc: "Tema, auto-lock Vault & sync",
        accent: "from-slate-500 to-zinc-600",
      },
    ],
  },
  {
    id: "video",
    title: "Video & Cinema",
    items: [
      {
        name: "Reels",
        path: "/reels",
        icon: Flame,
        badge: "Swipe",
        desc: "Video pendek vertikal acak",
        accent: "from-violet-500 to-fuchsia-600",
      },
      {
        name: "Javtiful",
        path: "/javtiful",
        icon: Clapperboard,
        desc: "JAV HD dengan preview",
        accent: "from-amber-500 to-orange-600",
      },
      {
        name: "Jav.Guru",
        path: "/hanimetv",
        icon: Tv,
        desc: "Streaming JAV multi-server",
        accent: "from-cyan-500 to-sky-600",
      },
      {
        name: "HentaiPlay",
        path: "/hentaiplay",
        icon: CirclePlay,
        desc: "Anime sub Indo 1080p",
        accent: "from-fuchsia-500 to-purple-600",
      },
      {
        name: "Porn3dx",
        path: "/porn3dx",
        icon: Box,
        desc: "Animasi & render 3D",
        accent: "from-teal-500 to-emerald-600",
      },
      {
        name: "CavPorn",
        path: "/cavporn",
        icon: Video,
        desc: "Streaming video HLS cepat",
        accent: "from-sky-500 to-blue-600",
      },
      {
        name: "Oreno3D",
        path: "/oreno3d",
        icon: Sparkles,
        desc: "3D MMD & animasi anime Iwara",
        accent: "from-teal-500 to-violet-600",
      },
      {
        name: "Iwara",
        path: "/iwara",
        icon: MonitorPlay,
        desc: "Video 3D MMD langsung iwara.tv",
        accent: "from-sky-500 to-indigo-600",
      },
      {
        name: "TeraBox Watch",
        path: "/terabox",
        icon: Cloud,
        badge: "Player",
        desc: "Putar link video & file TeraBox",
        accent: "from-blue-500 to-cyan-500",
      },
    ],
  },
  {
    id: "manga",
    title: "Manga & Doujin",
    items: [
      {
        name: "Doujin Desu",
        path: "/doujin",
        icon: Book,
        desc: "Manga & manhwa sub Indo",
        accent: "from-amber-500 to-orange-600",
      },
      {
        name: "Nhentai",
        path: "/nhentai",
        icon: BookOpen,
        desc: "Pustaka doujinshi lengkap",
        accent: "from-purple-500 to-violet-600",
      },
    ],
  },
  {
    id: "photos",
    title: "Galeri & Foto",
    items: [
      {
        name: "Cosplay Tele",
        path: "/cosplay",
        icon: Shirt,
        desc: "Set foto cosplay HD",
        accent: "from-indigo-500 to-violet-600",
      },
      {
        name: "Rule34",
        path: "/rule34",
        icon: Image,
        desc: "Ilustrasi & video komunitas",
        accent: "from-violet-500 to-purple-600",
      },
      {
        name: "Realbooru",
        path: "/realbooru",
        icon: Images,
        desc: "Galeri foto & video tag",
        accent: "from-emerald-500 to-teal-600",
      },
      {
        name: "Coomer",
        path: "/coomer",
        icon: Users,
        desc: "Arsip kreator komunitas",
        accent: "from-blue-500 to-indigo-600",
      },
      {
        name: "Fapello",
        path: "/fapello",
        icon: Camera,
        desc: "Koleksi foto model & kreator",
        accent: "from-pink-500 to-rose-600",
      },
    ],
  },
];

export const isPathActive = (pathname, itemPath) => {
  if (itemPath === "/") return pathname === "/";
  return pathname === itemPath || pathname.startsWith(`${itemPath}/`);
};

export function getRouteMeta(pathname) {
  if (pathname === "/") {
    return { name: "Beranda", category: "Dashboard", icon: Home, path: "/" };
  }
  for (const cat of NAV_CATEGORIES) {
    for (const item of cat.items) {
      if (isPathActive(pathname, item.path)) {
        return {
          ...item,
          category: cat.title,
          isDetail: pathname !== item.path,
        };
      }
    }
  }
  if (pathname.startsWith("/creator/")) {
    return { name: "Kreator", category: "Galeri & Foto", icon: Users, path: pathname, isDetail: true };
  }
  return { name: "Jelajah", category: "ApiCos", icon: Home, path: pathname };
}
