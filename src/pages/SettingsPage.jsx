import React, { useState } from "react";
import axios from "axios";
import {
  Settings,
  Sun,
  Moon,
  Lock,
  Unlock,
  Cloud,
  RefreshCw,
  History,
  Trash2,
  Check,
  Search,
  Database,
  ShieldCheck,
  Palette,
  Sparkles,
  RotateCcw,
} from "lucide-react";
import { CatalogHeader } from "../components/ui/CatalogKit";
import { useTheme, ACCENT_PALETTES, GLOW_LEVELS } from "../context/ThemeContext";
import { useVault } from "../context/VaultContext";
import { useFavorites } from "../hooks/useFavorites";
import { useWatchHistory } from "../hooks/useWatchHistory";
import {
  getSavedTeraBoxCookie,
  saveTeraBoxCookie,
} from "../services/teraboxService";

const AUTOLOCK_OPTIONS = [
  { value: 0, label: "Nonaktif" },
  { value: 5, label: "5 menit" },
  { value: 15, label: "15 menit" },
  { value: 30, label: "30 menit" },
  { value: 60, label: "60 menit" },
];

export default function SettingsPage() {
  const { theme, setTheme, accent, setAccent, glow, setGlow, resetAppearance } = useTheme();
  const { isUnlocked, lockVault, autoLockMinutes, setAutoLockMinutes } = useVault();
  const { syncKey, syncStatus, syncNow, favorites } = useFavorites();
  const { history, clearHistory } = useWatchHistory();

  const [syncInput, setSyncInput] = useState(syncKey || "apicos-main");
  const [tbCookie, setTbCookie] = useState(() => getSavedTeraBoxCookie());
  const [notice, setNotice] = useState(null);
  const [clearingCache, setClearingCache] = useState(false);

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const handleSaveSync = async (e) => {
    e.preventDefault();
    const updated = await syncNow(syncInput);
    flash(`Sinkronisasi Favorit selesai (${updated?.length || 0} item).`);
  };

  const handleSaveTbCookie = (e) => {
    e.preventDefault();
    saveTeraBoxCookie(tbCookie);
    flash(tbCookie.trim() ? "Cookie TeraBox disimpan di browser ini." : "Cookie TeraBox dihapus.");
  };

  const handleClearSearchHistory = () => {
    try {
      localStorage.removeItem("apicos_search_history");
      flash("Riwayat pencarian dihapus.");
    } catch {
      // ignore
    }
  };

  const handleClearServerCache = async () => {
    setClearingCache(true);
    try {
      const res = await axios.post("/api/health/clear-cache");
      flash(`Cache server dibersihkan (${res.data?.totalCleared ?? 0} entri).`);
    } catch (err) {
      flash(`Gagal membersihkan cache: ${err.response?.data?.error || err.message}`);
    } finally {
      setClearingCache(false);
    }
  };

  return (
    <div className="min-h-screen text-white pb-24 pt-5 md:pt-7 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-5">
        <CatalogHeader
          badge="Preferensi & Privasi"
          icon={Settings}
          title="Pengaturan ApiCos"
          subtitle="Atur tema tampilan, kunci otomatis Vault pribadi, sinkronisasi favorit, cookie TeraBox, dan pembersihan riwayat atau cache."
        />

        {notice && (
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-xs text-emerald-300 flex items-center gap-2">
            <Check size={14} className="shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {/* 1. Theme & Accent Palette Customizer */}
        <section className="media-card rounded-3xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Palette size={16} className="text-accent-soft" />
              Tema &amp; Warna Aksen
            </h2>
            {(theme !== "dark" || accent !== "violet" || glow !== "subtle") && (
              <button
                type="button"
                onClick={() => {
                  resetAppearance();
                  flash("Tampilan dikembalikan ke default.");
                }}
                className="text-[11px] font-semibold text-gray-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw size={12} />
                Reset Default
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={`chip ${theme !== "light" ? "chip-active" : ""}`}
            >
              <Moon size={13} />
              <span>Gelap (Default)</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={`chip ${theme === "light" ? "chip-active" : ""}`}
            >
              <Sun size={13} />
              <span>Terang</span>
            </button>
          </div>

          <div className="space-y-2.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block">
              Palet Warna Aksen
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
              {ACCENT_PALETTES.map((p) => {
                const active = accent === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setAccent(p.id);
                      flash(`Warna aksen diubah ke ${p.label}.`);
                    }}
                    className={`p-2.5 rounded-2xl border flex items-center gap-2.5 transition-all cursor-pointer ${
                      active
                        ? "bg-accent/15 border-accent text-white shadow-soft"
                        : "bg-surface-200/70 border-white/[0.08] text-gray-300 hover:border-white/25 hover:text-white"
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center shadow-sm"
                      style={{ background: p.swatch }}
                    >
                      {active && <Check size={13} className="text-[#fff]" />}
                    </span>
                    <span className="text-xs font-semibold truncate">{p.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 inline-flex items-center gap-1.5">
              <Sparkles size={12} className="text-accent-soft" />
              Intensitas Glow Latar
            </span>
            <div className="flex flex-wrap gap-2">
              {GLOW_LEVELS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setGlow(g.id);
                    flash(`Intensitas glow diatur ke ${g.label}.`);
                  }}
                  className={`chip ${glow === g.id ? "chip-active" : ""}`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 2. Vault Auto-Lock */}
        <section className="media-card rounded-3xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck size={16} className="text-emerald-400" />
              Keamanan &amp; Auto-Lock Vault
            </h2>
            <span className="text-[11px] font-semibold inline-flex items-center gap-1 text-gray-400">
              {isUnlocked ? (
                <>
                  <Unlock size={12} className="text-emerald-400" /> Terbuka
                </>
              ) : (
                <>
                  <Lock size={12} className="text-amber-400" /> Terkunci
                </>
              )}
            </span>
          </div>
          <p className="text-xs text-gray-400">
            Otomatis mengunci kembali halaman pribadi (Video &amp; Foto Pribadi) setelah tidak ada aktivitas selama durasi yang dipilih. Tip: tekan tombol <code className="text-gray-200">Esc</code> 2× cepat untuk layar kamuflase instan.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {AUTOLOCK_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setAutoLockMinutes(opt.value);
                  flash(
                    opt.value === 0
                      ? "Auto-Lock Vault dinonaktifkan."
                      : `Auto-Lock Vault diatur ke ${opt.label}.`
                  );
                }}
                className={`chip ${autoLockMinutes === opt.value ? "chip-active" : ""}`}
              >
                {opt.label}
              </button>
            ))}

            {isUnlocked && (
              <button
                type="button"
                onClick={() => {
                  lockVault();
                  flash("Vault berhasil dikunci.");
                }}
                className="ml-auto px-3 py-1.5 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Lock size={12} /> Kunci Sekarang
              </button>
            )}
          </div>
        </section>

        {/* 3. Favorites Cloud Sync */}
        <section className="media-card rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Cloud size={16} className="text-emerald-400" />
              Cloud Sync Favorit ({favorites.length} item)
            </h2>
            <span className="text-[11px] text-gray-400">
              Status: {syncStatus === "syncing" ? "Menyinkronkan..." : syncStatus === "error" ? "Gagal" : "Siap"}
            </span>
          </div>
          <form onSubmit={handleSaveSync} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={syncInput}
              onChange={(e) => setSyncInput(e.target.value)}
              placeholder="Kode sync (mis. apicos-main)"
              className="flex-1 h-10 px-3.5 rounded-xl bg-surface-200 border border-white/10 text-xs text-white font-mono focus:outline-none focus:border-accent/50"
            />
            <button type="submit" className="btn-primary h-10 px-4 text-xs shrink-0 cursor-pointer">
              <RefreshCw size={13} />
              <span>Simpan &amp; Sinkronkan</span>
            </button>
          </form>
        </section>

        {/* 4. TeraBox Cookie */}
        <section className="media-card rounded-3xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Lock size={16} className="text-cyan-400" />
            Cookie TeraBox (<code className="text-xs font-mono text-gray-300">ndus</code>)
          </h2>
          <p className="text-xs text-gray-400">
            Disimpan secara lokal di browser ini untuk membuka link share TeraBox Watch tanpa mengedit file <code className="text-gray-200">.env</code>.
          </p>
          <form onSubmit={handleSaveTbCookie} className="flex flex-col sm:flex-row gap-2">
            <input
              type="password"
              value={tbCookie}
              onChange={(e) => setTbCookie(e.target.value)}
              placeholder="Tempel nilai ndus=..."
              className="flex-1 h-10 px-3.5 rounded-xl bg-surface-200 border border-white/10 text-xs text-white focus:outline-none focus:border-accent/50"
            />
            <button type="submit" className="btn-primary h-10 px-4 text-xs shrink-0 cursor-pointer">
              <Check size={13} />
              <span>Simpan</span>
            </button>
          </form>
        </section>

        {/* 5. Data & Cache Cleanup */}
        <section className="media-card rounded-3xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Database size={16} className="text-amber-400" />
            Riwayat &amp; Cache
          </h2>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => {
                clearHistory();
                flash("Riwayat tontonan/bacaan dibersihkan.");
              }}
              className="btn-ghost text-xs py-2 px-3.5 border border-white/10 cursor-pointer"
            >
              <History size={13} className="text-accent-soft" />
              <span>Hapus Riwayat Tontonan ({history.length})</span>
            </button>

            <button
              type="button"
              onClick={handleClearSearchHistory}
              className="btn-ghost text-xs py-2 px-3.5 border border-white/10 cursor-pointer"
            >
              <Search size={13} className="text-cyan-400" />
              <span>Hapus Riwayat Pencarian</span>
            </button>

            <button
              type="button"
              onClick={handleClearServerCache}
              disabled={clearingCache}
              className="btn-ghost text-xs py-2 px-3.5 border border-white/10 cursor-pointer disabled:opacity-60"
            >
              <Trash2 size={13} className="text-amber-400" />
              <span>{clearingCache ? "Membersihkan..." : "Bersihkan Cache Server"}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
