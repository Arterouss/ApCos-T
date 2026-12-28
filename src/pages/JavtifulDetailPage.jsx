import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Film,
  Loader2,
  AlertCircle,
  ExternalLink,
  Download,
  RotateCcw,
  RotateCw,
  Gauge,
  Maximize,
  Tag,
  User,
  Play,
} from "lucide-react";
import { getJavtifulDetail } from "../services/javtifulService";
import FavoriteButton from "../components/FavoriteButton";
import { downloadMedia, getSafeFilename } from "../utils/downloadHelper";
import { recordWatchHistory } from "../hooks/useWatchHistory";
import {
  useVideoResume,
  useVideoShortcuts,
  ResumePromptBanner,
} from "../components/ui/PlayerControlsBar";

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

export default function JavtifulDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedStreamIdx, setSelectedStreamIdx] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [downloading, setDownloading] = useState(false);

  const videoRef = useRef(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    let mounted = true;
    async function load() {
      setLoading(true);
      setError(null);
      setSelectedStreamIdx(0);
      try {
        const res = await getJavtifulDetail(decodeURIComponent(slug));
        if (mounted) {
          setData(res);
          if (res?.title) {
            recordWatchHistory({
              id: `javtiful-${slug}`,
              link: `/javtiful/${encodeURIComponent(decodeURIComponent(slug))}`,
              title: res.title,
              cover_url: res.cover_url || res.thumbnail,
              type: "JAV",
              source: "Javtiful",
            });
          }
        }
      } catch (err) {
        if (mounted) setError(err.response?.data?.error || err.message || "Gagal memuat video.");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [slug]);

  const streams = data?.streams || [];
  const activeStream = streams[selectedStreamIdx] || streams[0] || null;
  useVideoShortcuts(videoRef, Boolean(activeStream));
  const { resumeAt, resumePlayback, dismissResume } = useVideoResume(
    videoRef,
    slug ? `javtiful-${slug}` : null,
    Boolean(activeStream)
  );

  const seekBy = (delta) => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, Math.min(el.duration || Infinity, (el.currentTime || 0) + delta));
  };

  const cycleSpeed = () => {
    setSpeed((prev) => {
      const next = SPEED_OPTIONS[(SPEED_OPTIONS.indexOf(prev) + 1) % SPEED_OPTIONS.length];
      if (videoRef.current) videoRef.current.playbackRate = next;
      return next;
    });
  };

  const requestFullscreen = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    else if (el.webkitEnterFullscreen) el.webkitEnterFullscreen();
  };

  const handleDownload = async () => {
    if (!activeStream) return;
    setDownloading(true);
    const filename = getSafeFilename(data?.title || "javtiful_video", activeStream.directUrl || activeStream.url, "video");
    try {
      await downloadMedia(`${activeStream.url}&download=1&filename=${encodeURIComponent(filename)}`, filename);
    } catch (err) {
      alert("Gagal mengunduh video: " + err.message);
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-white">
        <Loader2 size={36} className="text-amber-400 animate-spin" />
        <p className="text-xs font-mono uppercase tracking-widest text-amber-300">
          Menyiapkan Stream HD...
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-white px-4 text-center">
        <div className="glass-card p-8 rounded-3xl max-w-md border border-white/10 space-y-4">
          <AlertCircle size={36} className="text-rose-400 mx-auto" />
          <h2 className="text-lg font-bold">Video Tidak Tersedia</h2>
          <p className="text-xs text-gray-400">{error}</p>
          <button
            onClick={() => navigate("/javtiful")}
            className="px-6 py-2.5 rounded-full bg-amber-500 text-black font-bold text-xs cursor-pointer"
          >
            Kembali ke Katalog
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-white pb-24 pt-4 md:pt-8 px-3 sm:px-6 md:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass-card border border-white/10 hover:border-amber-500/40 text-xs sm:text-sm font-semibold text-gray-300 hover:text-white cursor-pointer"
          >
            <ArrowLeft size={16} /> Kembali
          </button>

          {data.original_url && (
            <a
              href={data.original_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full glass-card border border-white/10 text-xs font-semibold text-gray-400 hover:text-amber-300"
            >
              <span>Sumber</span>
              <ExternalLink size={13} />
            </a>
          )}
        </div>

        {/* Video Player Container */}
        <div className="rounded-3xl overflow-hidden bg-black border border-white/10 shadow-2xl">
          <div className="aspect-video bg-black relative flex items-center justify-center">
            {activeStream ? (
              <video
                key={activeStream.url}
                ref={videoRef}
                src={activeStream.url}
                poster={data.cover_url || undefined}
                controls
                autoPlay
                playsInline
                preload="metadata"
                onLoadedMetadata={(e) => {
                  e.currentTarget.playbackRate = speed;
                }}
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              <div className="text-center p-6 space-y-3">
                <Film size={40} className="text-gray-600 mx-auto" />
                <p className="text-xs text-gray-400">
                  Stream tidak tersedia langsung. Coba buka sumber asli.
                </p>
                {data.original_url && (
                  <a
                    href={data.original_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-amber-500 text-black text-xs font-bold"
                  >
                    Tonton di Javtiful <ExternalLink size={13} />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Mobile Ergonomic Controls + Quality Switcher */}
          {activeStream && (
            <>
              <ResumePromptBanner
                resumeAt={resumeAt}
                onResume={resumePlayback}
                onDismiss={dismissResume}
              />
              <div className="px-3 py-2.5 sm:px-5 sm:py-3 bg-surface-50 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => seekBy(-10)}
                  className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-amber-500/20 text-xs font-bold text-gray-200 hover:text-amber-300 flex items-center gap-1 cursor-pointer active:scale-95"
                >
                  <RotateCcw size={13} /> 10s
                </button>
                <button
                  type="button"
                  onClick={() => seekBy(10)}
                  className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-amber-500/20 text-xs font-bold text-gray-200 hover:text-amber-300 flex items-center gap-1 cursor-pointer active:scale-95"
                >
                  10s <RotateCw size={13} />
                </button>
                <button
                  type="button"
                  onClick={cycleSpeed}
                  className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs font-mono font-bold text-amber-300 flex items-center gap-1 cursor-pointer"
                >
                  <Gauge size={13} /> {speed}x
                </button>
              </div>

              <div className="flex items-center gap-2">
                {streams.length > 1 && (
                  <div className="flex items-center gap-1 bg-black/50 p-0.5 rounded-xl border border-white/10">
                    {streams.map((s, idx) => (
                      <button
                        key={s.label + idx}
                        type="button"
                        onClick={() => setSelectedStreamIdx(idx)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          idx === selectedStreamIdx
                            ? "bg-amber-500 text-black"
                            : "text-gray-400 hover:text-white"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={downloading}
                  className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {downloading ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                  <span className="hidden sm:inline">Unduh</span>
                </button>

                <button
                  type="button"
                  onClick={requestFullscreen}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 cursor-pointer"
                  title="Layar Penuh"
                >
                  <Maximize size={14} />
                </button>
              </div>
            </div>
            </>
          )}
        </div>

        {/* Title & Metadata */}
        <div className="glass-card p-5 sm:p-6 rounded-3xl border border-white/10 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <h1 className="text-lg sm:text-xl md:text-2xl font-bold text-white leading-snug">
              {data.title}
            </h1>
            <FavoriteButton
              item={{
                id: `javtiful_${data.id}`,
                title: data.title,
                cover_url: data.cover_url,
                link: `/javtiful/${encodeURIComponent(data.slug)}`,
                type: "JAV Streaming",
                source: "Javtiful",
              }}
              variant="detail"
              showText={true}
            />
          </div>

          {/* Actresses */}
          {data.actresses?.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-gray-400 flex items-center gap-1">
                <User size={13} className="text-amber-400" /> Aktris:
              </span>
              {data.actresses.map((a) => (
                <span
                  key={a}
                  className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold"
                >
                  {a}
                </span>
              ))}
            </div>
          )}

          {/* Tags */}
          {data.tags?.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-gray-400 flex items-center gap-1">
                <Tag size={13} className="text-rose-400" /> Tag:
              </span>
              {data.tags.map((t) => (
                <span
                  key={t}
                  className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-gray-300 text-xs"
                >
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Related Videos */}
        {data.related?.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Play size={18} className="text-amber-400" /> Video JAV Terkait
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
              {data.related.map((rel) => (
                <div
                  key={rel.id}
                  onClick={() => navigate(`/javtiful/${encodeURIComponent(rel.slug)}`)}
                  className="group rounded-2xl overflow-hidden bg-neutral-900 border border-white/10 hover:border-amber-500/40 cursor-pointer transition-all"
                >
                  <div className="aspect-video relative bg-black overflow-hidden">
                    {rel.cover_url ? (
                      <img
                        src={rel.cover_url}
                        alt={rel.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-700">
                        <Film size={24} />
                      </div>
                    )}
                    {rel.duration && (
                      <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-mono text-white">
                        {rel.duration}
                      </span>
                    )}
                  </div>
                  <div className="p-2.5">
                    <p className="text-xs font-semibold text-gray-200 line-clamp-2 group-hover:text-amber-400 transition-colors">
                      {rel.title}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
