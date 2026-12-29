import { useState, useEffect, lazy, Suspense } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useLocation,
  useNavigationType,
  Navigate,
} from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import GlobalSearchModal from "./components/GlobalSearchModal";
import Sidebar from "./components/Sidebar";
import TopHeader from "./components/TopHeader";
import MobileBottomNav from "./components/MobileBottomNav";
import CamouflageOverlay from "./components/CamouflageOverlay";
import ErrorBoundary from "./components/ErrorBoundary";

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
const Oreno3dPage = lazy(() => import("./pages/Oreno3dPage"));
const Oreno3dDetailPage = lazy(() => import("./pages/Oreno3dDetailPage"));
const IwaraPage = lazy(() => import("./pages/IwaraPage"));
const IwaraDetailPage = lazy(() => import("./pages/IwaraDetailPage"));
const TeraBoxPage = lazy(() => import("./pages/TeraBoxPage"));
const StatusPage = lazy(() => import("./pages/StatusPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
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
  <div
    className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24"
    aria-busy="true"
    aria-label="Memuat halaman"
  >
    <div className="skeleton h-8 w-48 rounded-xl mb-3" />
    <div className="skeleton h-4 w-72 max-w-full rounded-lg mb-8" />
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="rounded-2xl bg-surface-50 border border-white/[0.06] p-3 space-y-3">
          <div className="skeleton aspect-video rounded-xl" />
          <div className="skeleton h-3.5 w-4/5 rounded-md" />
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
  "/oreno3d",
  "/iwara",
  "/cosplay",
  "/cavporn",
  "/doujin",
  "/nhentai",
  "/realbooru",
  "/javtiful",
]);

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
      <ErrorBoundary resetKey={location.pathname}>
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

            <Route path="/hanimetv" element={<HanimeTvPage onOpenSidebar={onOpenSidebar} />} />
            <Route path="/hanimetv/:slug" element={<HanimeTvDetailPage />} />

            <Route path="/porn3dx" element={<Porn3dxPage onOpenSidebar={onOpenSidebar} />} />
            <Route path="/porn3dx/:slug" element={<Porn3dxDetailPage />} />

            <Route path="/hentaiplay" element={<HentaiPlayPage onOpenSidebar={onOpenSidebar} />} />
            <Route path="/hentaiplay/video/:slug" element={<HentaiPlayDetailPage />} />

            <Route path="/rule34" element={<Rule34Page onOpenSidebar={onOpenSidebar} />} />
            <Route path="/rule34video" element={<Navigate to="/rule34" replace />} />

            <Route path="/coomer" element={<CoomerPage onOpenSidebar={onOpenSidebar} />} />
            <Route path="/coomer/:service/:id" element={<CoomerDetailPage />} />

            <Route path="/fapello" element={<FapelloPage onOpenSidebar={onOpenSidebar} />} />
            <Route path="/fapello/:slug" element={<FapelloDetailPage />} />

            <Route path="/oreno3d" element={<Oreno3dPage onOpenSidebar={onOpenSidebar} />} />
            <Route path="/oreno3d/:id" element={<Oreno3dDetailPage />} />
            <Route path="/iwara" element={<IwaraPage onOpenSidebar={onOpenSidebar} />} />
            <Route path="/iwara/:id" element={<IwaraDetailPage />} />
            <Route path="/iwara/:id/*" element={<IwaraDetailPage />} />
            <Route path="/terabox" element={<TeraBoxPage />} />
            <Route path="/status" element={<StatusPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/balbums" element={<Navigate to="/oreno3d" replace />} />
            <Route path="/balbums/*" element={<Navigate to="/oreno3d" replace />} />

            <Route path="/cosplay" element={<CosplayTelePage onOpenSidebar={onOpenSidebar} />} />
            <Route path="/cosplay/:slug" element={<CosplayDetailPage />} />

            <Route path="/cavporn" element={<CavPornPage onOpenSidebar={onOpenSidebar} />} />
            <Route path="/cavporn/:id/:slug" element={<CavPornDetailPage />} />

            <Route path="/doujin" element={<DoujinPage onOpenSidebar={onOpenSidebar} />} />
            <Route path="/doujin/chapter/*" element={<DoujinReaderPage />} />
            <Route path="/doujin/*" element={<DoujinDetailPage />} />

            <Route path="/nhentai" element={<NhentaiPage onOpenSidebar={onOpenSidebar} />} />
            <Route path="/realbooru" element={<RealbooruPage onOpenSidebar={onOpenSidebar} />} />

            <Route path="/reels" element={<ReelsPage />} />
            <Route path="/javtiful" element={<JavtifulPage onOpenSidebar={onOpenSidebar} />} />
            <Route path="/javtiful/*" element={<JavtifulDetailPage />} />

            <Route path="/anime" element={<Navigate to="/" replace />} />
            <Route path="/anime/*" element={<Navigate to="/" replace />} />
          </Routes>
        </AnimatePresence>
      </Suspense>
      </ErrorBoundary>
    </>
  );
};

function App() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);
  const [isRailCollapsed, setIsRailCollapsed] = useState(() => {
    try {
      return localStorage.getItem("apicos_sidebar_rail") === "1";
    } catch {
      return false;
    }
  });

  const onOpenSidebar = () => setIsSidebarOpen((prev) => !prev);
  const onOpenSearch = () => setIsGlobalSearchOpen(true);
  const onCloseSearch = () => setIsGlobalSearchOpen(false);
  const onToggleRail = () => {
    setIsRailCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("apicos_sidebar_rail", next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  // Global Keyboard Shortcut: Ctrl+K / Cmd+K (search) & Ctrl+B (collapse sidebar)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsGlobalSearchOpen((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        onToggleRail();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <ErrorBoundary>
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
                isRailCollapsed={isRailCollapsed}
                onToggleRail={onToggleRail}
              />
            </VaultProvider>
          </PortalProvider>
        </ThemeProvider>
      </Router>
    </ErrorBoundary>
  );
}

function AppContent({
  isSidebarOpen,
  setIsSidebarOpen,
  onOpenSidebar,
  onOpenSearch,
  isGlobalSearchOpen,
  onCloseSearch,
  isRailCollapsed,
  onToggleRail,
}) {
  const { isReaderOpen } = usePortalMode();
  const location = useLocation();
  const isReaderRoute = location.pathname.startsWith("/doujin/chapter") || isReaderOpen;

  // Close mobile/tablet overlay menu automatically on route change
  useEffect(() => {
    setIsSidebarOpen(false);
  }, [location.pathname, setIsSidebarOpen]);

  const contentOffsetClass = isReaderRoute
    ? "pl-0 pb-0"
    : isRailCollapsed
      ? "md:pl-[76px] pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:pb-6"
      : "md:pl-[76px] lg:pl-64 pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:pb-6";

  return (
    <div className="min-h-screen text-white relative bg-surface">
      {/* Skip to content link (Aksesibilitas Keyboard & Screen Reader) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-accent focus:text-[#fff] focus:font-bold focus:text-xs focus:shadow-xl"
      >
        Lewati ke konten utama
      </a>
      {/* Ambient subtle radial glow */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden" aria-hidden="true">
        <div
          className="absolute inset-x-0 top-0 h-[520px]"
          style={{
            background:
              "radial-gradient(60% 60% at 15% 0%, rgb(var(--accent) / var(--glow-a, 0.10)) 0%, transparent 70%), radial-gradient(50% 50% at 90% 10%, rgb(var(--accent-2) / var(--glow-b, 0.08)) 0%, transparent 70%)",
          }}
        />
      </div>

      {/* Hybrid Navigation Shell */}
      <div className="relative z-10 flex">
        {!isReaderRoute && (
          <Sidebar
            isOpen={isSidebarOpen}
            onClose={() => setIsSidebarOpen(false)}
            onOpenSearch={onOpenSearch}
            isRailCollapsed={isRailCollapsed}
            onToggleRail={onToggleRail}
          />
        )}

        <main
          id="main-content"
          tabIndex={-1}
          className={`flex-1 ${contentOffsetClass} min-h-screen w-full overflow-x-clip transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] outline-none`}
        >
          {!isReaderRoute && (
            <TopHeader
              isRailCollapsed={isRailCollapsed}
              onToggleRail={onToggleRail}
              onOpenMobileMenu={() => setIsSidebarOpen(true)}
              onOpenSearch={onOpenSearch}
            />
          )}

          <AnimatedRoutes onOpenSidebar={onOpenSidebar} onOpenSearch={onOpenSearch} />
        </main>
      </div>

      {/* Fixed Mobile Bottom Navigation Bar */}
      {!isReaderRoute && (
        <MobileBottomNav
          isMenuOpen={isSidebarOpen}
          onOpenSidebar={onOpenSidebar}
          onOpenSearch={onOpenSearch}
        />
      )}

      {/* Global Search Modal */}
      <GlobalSearchModal isOpen={isGlobalSearchOpen} onClose={onCloseSearch} />
    </div>
  );
}

export default App;
