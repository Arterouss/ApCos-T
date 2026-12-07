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
import { Menu, Search, Zap, Loader2 } from "lucide-react";
import GlobalSearchModal from "./components/GlobalSearchModal";
import Sidebar from "./components/Sidebar";
import MobileBottomNav from "./components/MobileBottomNav";
import CamouflageOverlay from "./components/CamouflageOverlay";

import { PortalProvider, usePortalMode } from "./context/PortalContext";
import { VaultProvider } from "./context/VaultContext";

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
  <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-gray-400">
    <Loader2 size={28} className="text-[#ff2d55] animate-spin" />
    <span className="text-xs font-mono tracking-widest uppercase">Memuat Halaman...</span>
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

const AnimatedRoutes = ({ onOpenSidebar }) => {
  const location = useLocation();

  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<PageLoader />}>
        <AnimatePresence mode="wait">
          <Routes location={location} key={location.pathname}>
        <Route
          path="/"
          element={<Home onOpenSidebar={onOpenSidebar} />}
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
    </Router>
  );
}

// Inner component that can use PortalContext (inside PortalProvider)
function AppContent({ isSidebarOpen, setIsSidebarOpen, onOpenSidebar, onOpenSearch, isGlobalSearchOpen, onCloseSearch }) {
  const { isReaderOpen } = usePortalMode();

  const neon = '#ff2d55';
  const neonSecondary = '#ffb347';

  const location = useLocation();
  const isReaderRoute = location.pathname.startsWith('/doujin/chapter') || isReaderOpen;

  return (
    <div className="min-h-screen text-white relative bg-surface noise-overlay">
      {/* ── Global Ambient Background Orbs & Cyber Auroras ─────────── */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden transition-all duration-1000 transform-gpu">
        {/* Mobile: Ultra-lightweight zero-blur gradient (0% GPU overhead) */}
        <div
          className="md:hidden absolute inset-0 opacity-20 pointer-events-none"
          style={{
            background: 'radial-gradient(circle at 50% 10%, #ff2d55 0%, #ff6b35 35%, transparent 70%)',
          }}
        />

        {/* Desktop: Rich multi-layer ambient blur orbs */}
        <div className="hidden md:block absolute inset-0 pointer-events-none">
          <div
            className="absolute -top-[10%] left-[10%] w-[60%] h-[55%] rounded-full blur-[140px] opacity-[0.26] pointer-events-none"
            style={{ background: 'radial-gradient(circle, #ff2d55 0%, #ff6b35 50%, transparent 80%)' }}
          />
          <div
            className="absolute top-[25%] -right-[10%] w-[55%] h-[55%] rounded-full blur-[160px] opacity-[0.20] pointer-events-none"
            style={{ background: 'radial-gradient(circle, #ff375f 0%, #7c4dff 50%, transparent 80%)' }}
          />
          <div
            className="absolute -bottom-[10%] left-[25%] w-[50%] h-[50%] rounded-full blur-[150px] opacity-[0.18] pointer-events-none"
            style={{ background: 'radial-gradient(circle, #ff6b35 0%, #ff2d55 50%, transparent 80%)' }}
          />
        </div>

        <div
          className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent pointer-events-none"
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

        <main className={`flex-1 ${isReaderRoute ? 'pl-0 pb-0' : 'md:pl-72 pb-20 md:pb-0'} min-h-screen transition-all duration-300 w-full overflow-x-clip`}>
          {/* ── Mobile Top Bar (Hidden on reader routes) ──────────── */}
          {!isReaderRoute && (
            <div className="md:hidden sticky top-0 z-40 px-4 py-3 flex items-center justify-between"
              style={{
                background: 'rgba(8,8,12,0.92)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                borderBottom: '1px solid rgba(255,255,255,0.05)',
                boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
              }}
            >
              <button
                onClick={onOpenSidebar}
                className="p-2 bg-white/[0.04] hover:bg-white/[0.08] active:bg-white/[0.12] border border-white/[0.06] rounded-xl text-white transition-all flex items-center justify-center cursor-pointer"
                aria-label="Open Menu"
              >
                <Menu size={20} style={{ color: neon }} />
              </button>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg flex items-center justify-center"
                  style={{
                    background: `${neon}15`,
                    border: `1px solid ${neon}25`,
                  }}
                >
                  <Zap size={14} style={{ color: neon }} />
                </div>
                <span className="font-display font-black text-base bg-clip-text text-transparent tracking-tight transition-all duration-500"
                  style={{
                    backgroundImage: `linear-gradient(135deg, ${neon}, ${neonSecondary})`,
                  }}
                >
                  ApiCos
                </span>
              </div>
              <button
                onClick={onOpenSearch}
                className="p-2 bg-white/[0.04] hover:bg-white/[0.08] active:bg-white/[0.12] border border-white/[0.06] rounded-xl transition-all flex items-center justify-center cursor-pointer"
                style={{ color: neon }}
                aria-label="Cari di semua platform"
                title="Pencarian Cepat"
              >
                <Search size={18} />
              </button>
            </div>
          )}

          <AnimatedRoutes onOpenSidebar={onOpenSidebar} />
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
