import { useState, useEffect, lazy, Suspense } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useLocation,
  useNavigationType,
  Navigate
} from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { Search } from "lucide-react";
import { Link } from "react-router-dom";
import GlobalSearchModal from "./components/GlobalSearchModal";
import Sidebar from "./components/Sidebar";
import MobileBottomNav from "./components/MobileBottomNav";
import CamouflageOverlay from "./components/CamouflageOverlay";
import ThemeToggle from "./components/ThemeToggle";

import { PortalProvider, usePortalMode } from "./context/PortalContext";
import { VaultProvider } from "./context/VaultContext";
import { ThemeProvider } from "./context/ThemeContext";

const Home = lazy(() => import("./pages/Home"));
const CreatorPosts = lazy(() => import("./pages/CreatorPosts"));
const HanimeTvPage = lazy(() => import("./pages/HanimeTvPage"));
const HanimeTvDetailPage = lazy(() => import("./pages/HanimeTvDetailPage"));
const Rule34Page = lazy(() => import("./pages/Rule34Page"));
const CosplayTelePage = lazy(() => import("./pages/CosplayTelePage"));
const CosplayDetailPage = lazy(() => import("./pages/CosplayDetailPage"));
const CavPornPage = lazy(() => import("./pages/CavPornPage"));
const CavPornDetailPage = lazy(() => import("./pages/CavPornDetailPage"));
const DoujinPage = lazy(() => import("./pages/DoujinPage"));
const DoujinDetailPage = lazy(() => import("./pages/DoujinDetailPage"));
const DoujinReaderPage = lazy(() => import("./pages/DoujinReaderPage"));
const NhentaiPage = lazy(() => import("./pages/NhentaiPage"));
const Porn3dxPage = lazy(() => import("./pages/Porn3dxPage"));
const Porn3dxDetailPage = lazy(() => import("./pages/Porn3dxDetailPage"));
const CoomerPage = lazy(() => import("./pages/CoomerPage"));
const CoomerDetailPage = lazy(() => import("./pages/CoomerDetailPage"));
const FapelloPage = lazy(() => import("./pages/FapelloPage"));
const FapelloDetailPage = lazy(() => import("./pages/FapelloDetailPage"));
const BalbumsPage = lazy(() => import("./pages/BalbumsPage"));
const BalbumsDetailPage = lazy(() => import("./pages/BalbumsDetailPage"));
const HentaiPlayPage = lazy(() => import("./pages/HentaiPlayPage"));
const HentaiPlayDetailPage = lazy(() => import("./pages/HentaiPlayDetailPage"));
const FavoritesPage = lazy(() => import("./pages/FavoritesPage"));
const PersonalVideoPage = lazy(() => import("./pages/PersonalVideoPage"));
const PersonalPhotoPage = lazy(() => import("./pages/PersonalPhotoPage"));
const RealbooruPage = lazy(() => import("./pages/RealbooruPage"));
const JavtifulPage = lazy(() => import("./pages/JavtifulPage"));
const JavtifulDetailPage = lazy(() => import("./pages/JavtifulDetailPage"));
const ReelsPage = lazy(() => import("./pages/ReelsPage"));

const PageLoader = () => (
  <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-6 md:pt-10 pb-24" aria-busy="true" aria-label="Memuat halaman">
    <div className="skeleton h-8 w-48 rounded-xl mb-3" />
    <div className="skeleton h-4 w-72 max-w-full rounded-lg mb-8" />
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
      {Array.from({ length: 10 }).map((_, i) => (
        <div key={i} className="space-y-2.5">
          <div className="skeleton aspect-[3/4] rounded-2xl" />
          <div className="skeleton h-3 w-4/5 rounded-md" />
          <div className="skeleton h-3 w-1/2 rounded-md" />
        </div>
      ))}
    </div>
  </div>
);

const RESTORABLE_CATALOG_ROUTES = new Set([
  "/favorites",
  "/personal",
  "/personal-photo",
  "/hanimetv",
  "/porn3dx",
  "/hentaiplay",
  "/rule34",
  "/coomer",
  "/fapello",
  "/balbums",
  "/cosplay",
  "/cavporn",
  "/doujin",
  "/nhentai",
  "/realbooru",
  "/javtiful",
]);

// Jangan reset scroll ke atas saat user tekan Back (POP) atau kembali ke halaman katalog yang punya scroll restoration
const ScrollToTop = () => {
  const location = useLocation();
  const navType = useNavigationType();
  useEffect(() => {
    if (navType === "POP") return;
    if (RESTORABLE_CATALOG_ROUTES.has(location.pathname)) return;
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.pathname, navType]);
  return null;
};

const AnimatedRoutes = ({ onOpenSidebar, onOpenSearch }) => {
  const location = useLocation();

  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<PageLoader />}>
        <AnimatePresence mode="wait">
          <Routes location={location} key={location.pathname}>
        <Route
          path="/"
          element={<Home onOpenSidebar={onOpenSidebar} onOpenSearch={onOpenSearch} />}
        />
        <Route path="/creator/:service/:id" element={<CreatorPosts />} />
        
        <Route path="/favorites" element={<FavoritesPage onOpenSidebar={onOpenSidebar} />} />
        <Route path="/bookmark-anime" element={<Navigate to="/favorites" replace />} />
        <Route path="/personal" element={<PersonalVideoPage onOpenSidebar={onOpenSidebar} />} />
        <Route path="/personal-photo" element={<PersonalPhotoPage onOpenSidebar={onOpenSidebar} />} />

        <Route
          path="/hanimetv"
          element={<HanimeTvPage onOpenSidebar={onOpenSidebar} />}
        />
        <Route path="/hanimetv/:slug" element={<HanimeTvDetailPage />} />
        
        <Route
          path="/porn3dx"
          element={<Porn3dxPage onOpenSidebar={onOpenSidebar} />}
        />
        <Route path="/porn3dx/:slug" element={<Porn3dxDetailPage />} />

        <Route
          path="/hentaiplay"
          element={<HentaiPlayPage onOpenSidebar={onOpenSidebar} />}
        />
        <Route path="/hentaiplay/video/:slug" element={<HentaiPlayDetailPage />} />
        
        <Route
          path="/rule34"
          element={<Rule34Page onOpenSidebar={onOpenSidebar} />}
        />
        <Route path="/rule34video" element={<Navigate to="/rule34" replace />} />
        
        <Route
          path="/coomer"
          element={<CoomerPage onOpenSidebar={onOpenSidebar} />}
        />
        <Route path="/coomer/:service/:id" element={<CoomerDetailPage />} />
        
        <Route
          path="/fapello"
          element={<FapelloPage onOpenSidebar={onOpenSidebar} />}
        />
        <Route path="/fapello/:slug" element={<FapelloDetailPage />} />

        <Route
          path="/balbums"
          element={<BalbumsPage onOpenSidebar={onOpenSidebar} />}
        />
        <Route path="/balbums/album/:id" element={<BalbumsDetailPage />} />
        
        <Route
          path="/cosplay"
          element={<CosplayTelePage onOpenSidebar={onOpenSidebar} />}
        />
        <Route path="/cosplay/:slug" element={<CosplayDetailPage />} />
        <Route
          path="/cavporn"
          element={<CavPornPage onOpenSidebar={onOpenSidebar} />}
        />
        <Route path="/cavporn/:id/:slug" element={<CavPornDetailPage />} />
        <Route
          path="/doujin"
          element={<DoujinPage onOpenSidebar={onOpenSidebar} />}
        />
        <Route path="/doujin/chapter/*" element={<DoujinReaderPage />} />
        <Route path="/doujin/*" element={<DoujinDetailPage />} />
        
        <Route
          path="/nhentai"
          element={<NhentaiPage onOpenSidebar={onOpenSidebar} />}
        />

        <Route
          path="/realbooru"
          element={<RealbooruPage onOpenSidebar={onOpenSidebar} />}
        />

        <Route path="/reels" element={<ReelsPage />} />
        <Route path="/javtiful" element={<JavtifulPage onOpenSidebar={onOpenSidebar} />} />
        <Route path="/javtiful/*" element={<JavtifulDetailPage />} />

        <Route path="/anime" element={<Navigate to="/" replace />} />
        <Route path="/anime/*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
      </Suspense>
  </>
);
};

function App() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);

  const onOpenSidebar = () => setIsSidebarOpen(true);
  const onOpenSearch = () => setIsGlobalSearchOpen(true);
  const onCloseSearch = () => setIsGlobalSearchOpen(false);

  // Global Keyboard Shortcut: Ctrl+K / Cmd+K
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsGlobalSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <Router>
      <ThemeProvider>
        <PortalProvider>
          <VaultProvider>
            <CamouflageOverlay />
            <AppContent
              isSidebarOpen={isSidebarOpen}
              setIsSidebarOpen={setIsSidebarOpen}
              onOpenSidebar={onOpenSidebar}
              onOpenSearch={onOpenSearch}
              isGlobalSearchOpen={isGlobalSearchOpen}
              onCloseSearch={onCloseSearch}
            />
          </VaultProvider>
        </PortalProvider>
      </ThemeProvider>
    </Router>
  );
}

// Inner component that can use PortalContext (inside PortalProvider)
function AppContent({ isSidebarOpen, setIsSidebarOpen, onOpenSidebar, onOpenSearch, isGlobalSearchOpen, onCloseSearch }) {
  const { isReaderOpen } = usePortalMode();

  const location = useLocation();
  const isReaderRoute = location.pathname.startsWith('/doujin/chapter') || isReaderOpen;

  // Top bar HP: sembunyi saat scroll ke bawah, muncul saat scroll ke atas
  const [hideTopBar, setHideTopBar] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    let lastY = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        setScrolled(y > 8);
        if (Math.abs(y - lastY) > 6) {
          setHideTopBar(y > lastY && y > 120);
          lastY = y;
        }
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setHideTopBar(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen text-white relative bg-surface">
      {/* ── Ambient background (ringan, statis) ─────────────────────── */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <div
          className="absolute inset-x-0 top-0 h-[520px]"
          style={{
            background:
              'radial-gradient(60% 60% at 15% 0%, rgb(var(--accent) / 0.10) 0%, transparent 70%), radial-gradient(50% 50% at 90% 10%, rgb(var(--accent-2) / 0.08) 0%, transparent 70%)',
          }}
        />
      </div>

      {/* ── Sidebar & Content Wrapper ────────────────────────────── */}
      <div className="relative z-10 flex">
        {!isReaderRoute && (
          <Sidebar
            isOpen={isSidebarOpen}
            onClose={() => setIsSidebarOpen(false)}
            onOpenSearch={onOpenSearch}
          />
        )}

        <main className={`flex-1 ${isReaderRoute ? 'pl-0 pb-0' : 'md:pl-64 pb-24 md:pb-0'} min-h-screen w-full overflow-x-clip`}>
          {/* ── Mobile Top Bar ───────────────────────────────────── */}
          {!isReaderRoute && (
            <header
              className={`md:hidden sticky top-0 z-40 px-4 h-14 flex items-center justify-between transition-all duration-300 ${
                hideTopBar ? '-translate-y-full' : 'translate-y-0'
              } ${
                scrolled
                  ? 'bg-surface/85 backdrop-blur-xl border-b border-white/[0.06] shadow-soft'
                  : 'bg-surface/60 backdrop-blur-md border-b border-transparent'
              }`}
            >
              <Link to="/" className="flex items-center gap-2.5 active:scale-95 transition-transform">
                <img
                  src="/icon-192x192.png"
                  alt="ApiCos"
                  className="w-8 h-8 rounded-[10px] object-cover ring-1 ring-white/10"
                />
                <span className="font-display font-extrabold text-[17px] tracking-tight text-white">
                  Api<span className="text-accent-gradient">Cos</span>
                </span>
              </Link>
              <div className="flex items-center gap-2">
                <ThemeToggle />
                <button
                  onClick={onOpenSearch}
                  className="icon-btn"
                  aria-label="Cari di semua platform"
                  title="Pencarian Cepat"
                >
                  <Search size={18} />
                </button>
              </div>
            </header>
          )}

          <AnimatedRoutes onOpenSidebar={onOpenSidebar} onOpenSearch={onOpenSearch} />
        </main>
      </div>

      {/* ── Mobile Bottom Navigation Bar (Hidden on reader routes) ───── */}
      {!isReaderRoute && (
        <MobileBottomNav
          onOpenSidebar={onOpenSidebar}
          onOpenSearch={onOpenSearch}
        />
      )}

      {/* Global Search Modal */}
      <GlobalSearchModal
        isOpen={isGlobalSearchOpen}
        onClose={onCloseSearch}
      />
    </div>
  );
}

export default App;
