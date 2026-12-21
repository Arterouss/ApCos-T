import React, { useState, useEffect, useCallback } from "react";
import axios from "axios";
import {
  Activity,
  RefreshCw,
  CheckCircle2,
  ShieldAlert,
  XCircle,
  Trash2,
  Clock,
  Server,
} from "lucide-react";
import { CatalogHeader } from "../components/ui/CatalogKit";

export default function StatusPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [clearing, setClearing] = useState(false);
  const [notice, setNotice] = useState(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get("/api/health/sources");
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.error || err.message || "Gagal memeriksa status sumber.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleClearCache = async () => {
    setClearing(true);
    setNotice(null);
    try {
      const res = await axios.post("/api/health/clear-cache");
      const total = res.data?.totalCleared ?? 0;
      setNotice(`Cache server berhasil dibersihkan (${total} entri dihapus).`);
      loadStatus();
    } catch (err) {
      setNotice(`Gagal membersihkan cache: ${err.response?.data?.error || err.message}`);
    } finally {
      setClearing(false);
    }
  };

  const summary = data?.summary || { total: 0, ok: 0, blocked: 0, error: 0 };
  const sources = data?.sources || [];

  return (
    <div className="min-h-screen text-white pb-24 pt-5 md:pt-7 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <CatalogHeader
          badge="Monitoring Sumber"
          icon={Activity}
          title="Status Server & Sumber"
          subtitle="Pantau ketersediaan setiap sumber konten dari server secara langsung dan bersihkan cache memori jika data terasa basi."
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={loadStatus}
              disabled={loading}
              className="btn-primary text-xs py-2.5 px-4 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              <span>{loading ? "Memeriksa..." : "Cek Ulang Status"}</span>
            </button>

            <button
              type="button"
              onClick={handleClearCache}
              disabled={clearing}
              className="btn-ghost text-xs py-2.5 px-4 border border-white/10 cursor-pointer disabled:opacity-60"
            >
              <Trash2 size={14} className="text-amber-400" />
              <span>{clearing ? "Membersihkan..." : "Bersihkan Cache Server"}</span>
            </button>

            {data?.checkedAt && (
              <span className="text-[11px] text-gray-500 inline-flex items-center gap-1 ml-auto">
                <Clock size={12} />
                Dicek: {new Date(data.checkedAt).toLocaleTimeString("id-ID")}
              </span>
            )}
          </div>

          {notice && (
            <div className="mt-3 px-3.5 py-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-300">
              {notice}
            </div>
          )}
        </CatalogHeader>

        {/* Summary Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="media-card rounded-2xl p-4 space-y-1">
            <span className="text-[11px] text-gray-400 font-semibold inline-flex items-center gap-1.5">
              <Server size={13} className="text-accent-soft" /> Total Sumber
            </span>
            <p className="text-2xl font-display font-extrabold text-white">{summary.total}</p>
          </div>
          <div className="media-card rounded-2xl p-4 space-y-1">
            <span className="text-[11px] text-emerald-400 font-semibold inline-flex items-center gap-1.5">
              <CheckCircle2 size={13} /> Aktif Normal
            </span>
            <p className="text-2xl font-display font-extrabold text-emerald-400">{summary.ok}</p>
          </div>
          <div className="media-card rounded-2xl p-4 space-y-1">
            <span className="text-[11px] text-amber-400 font-semibold inline-flex items-center gap-1.5">
              <ShieldAlert size={13} /> Proteksi CF
            </span>
            <p className="text-2xl font-display font-extrabold text-amber-400">{summary.blocked}</p>
          </div>
          <div className="media-card rounded-2xl p-4 space-y-1">
            <span className="text-[11px] text-rose-400 font-semibold inline-flex items-center gap-1.5">
              <XCircle size={13} /> Gangguan
            </span>
            <p className="text-2xl font-display font-extrabold text-rose-400">{summary.error}</p>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="rounded-2xl bg-rose-950/30 border border-rose-500/30 p-4 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Source Cards */}
        {loading && sources.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="skeleton h-24 rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {sources.map((src) => {
              const isOk = src.status === "ok";
              const isBlocked = src.status === "blocked";
              const badgeCls = isOk
                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                : isBlocked
                  ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                  : "bg-rose-500/15 text-rose-300 border-rose-500/30";
              const label = isOk ? "Normal" : isBlocked ? "Cloudflare" : "Gangguan";

              return (
                <div
                  key={src.id}
                  className="media-card rounded-2xl p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-white truncate">{src.name}</h3>
                      <p className="text-[11px] text-gray-500">{src.category}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border shrink-0 ${badgeCls}`}
                    >
                      {label}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-gray-400 truncate">{src.note}</span>
                    <span className="font-mono font-semibold text-gray-300 shrink-0">
                      {src.latencyMs > 0 ? `${src.latencyMs} ms` : "-"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
