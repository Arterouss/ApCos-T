import React, { useEffect, useState, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  ArrowLeft,
  ExternalLink,
  Play,
  Eye,
  Heart,
  User,
  Tag,
  Sparkles,
  BookOpen,
  Loader2,
  Download,
  Film,
} from "lucide-react";
import { getOreno3dDetail, getOreno3dStream } from "../services/oreno3dService";
import FavoriteButton from "../components/FavoriteButton";
import MediaCard from "../components/ui/MediaCard";
import { usePersistentState } from "../hooks/usePersistentState";
import { recordWatchHistory } from "../hooks/useWatchHistory";
import PlayerControlsBar, {
  useVideoShortcuts,
  useVideoResume,
  ResumePromptBanner,
} from "../components/ui/PlayerControlsBar";

export default function Oreno3dDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [, setSavedFilter] = usePersistentState("oreno3d_filter", null);
  const [, setSavedPage] = usePersistentState("oreno3d_page", 1);
  const [, setSavedSearch] = usePersistentState("oreno3d_search", "");

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [streams, setStreams] = useState([]);
  const [selectedStreamIdx, setSelectedStreamIdx] = useState(0);
  const [streamLoading, setStreamLoading] = useState(false);
  const [streamChecked, setStreamChecked] = useState(false);
  const videoRef = useRef(null);
  useVideoShortcuts(videoRef, streams.length > 0);
  const { resumeAt, resumePlayback, dismissResume } = useVideoResume(
    videoRef,
    data?.id ? `oreno3d-${data.id}` : null,
    streams.length > 0
  );

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      setStreams([]);
      setStreamChecked(false);
      setSelectedStreamIdx(0);
      try {
        const detail = await getOreno3dDetail(id);
        if (!active) return;
        setData(detail);
        recordWatchHistory({
          id: `oreno3d-${detail.id}`,
          link: `/oreno3d/${encodeURIComponent(detail.id)}`,
          title: detail.title,
          cover_url: detail.thumbnail,
          type: "3D Video",
          source: "Oreno3D",
        });

        if (detail?.iwaraVideoId) {
          setStreamLoading(true);
          try {
            const sRes = await getOreno3dStream(detail.iwaraVideoId);
            if (active && Array.isArray(sRes?.rawVideoUrls) && sRes.rawVideoUrls.length > 0) {
              setStreams(sRes.rawVideoUrls);
            }
          } catch {
            // Fallback ke tombol tonton langsung
          } finally {
            if (active) {
              setStreamLoading(false);
              setStreamChecked(true);
            }
          }
        } else {
          setStreamChecked(true);
        }
      } catch (err) {
        if (active) setError(err.response?.data?.error || err.message || "Gagal memuat detail video.");
      } finally {
        if (active) setLoading(false);
      }
    }
    if (id) load();
    return () => {
      active = false;
    };
  }, [id]);

  const applyFilterAndGo = (type, filterId, label) => {
    setSavedSearch("");
    setSavedFilter({ type, id: filterId, label });
    setSavedPage(1);
    navigate("/oreno3d");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-gray-400">
        <Loader2 size={32} className="text-accent animate-spin" />
        <p className="text-xs font-mono uppercase tracking-widest">Memuat Detail Oreno3D...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center space-y-4">
        <Film size={40} className="text-rose-400" />
        <p className="text-sm text-gray-300">{error || "Video tidak ditemukan."}</p>
        <Link to="/oreno3d" className="btn-primary text-xs">
          Kembali ke Oreno3D
        </Link>
      </div>
    );
  }

  const activeStream = streams[selectedStreamIdx];
  const proxiedStreamUrl = activeStream
    ? `/api/proxy?url=${encodeURIComponent(activeStream.url)}&referer=${encodeURIComponent(activeStream.referer || "https://www.iwara.tv/")}`
    : null;

  return (
    <div className="min-h-screen text-white pb-24 pt-4 md:pt-7 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Action Row */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate("/oreno3d")}
            className="btn-ghost text-xs sm:text-sm py-2 px-3.5"
          >
            <ArrowLeft size={16} />
            <span>Kembali ke Oreno3D</span>
          </button>

          <FavoriteButton
            item={{
              id: `oreno3d-${data.id}`,
              link: `/oreno3d/${encodeURIComponent(data.id)}`,
              title: data.title,
              cover_url: data.thumbnail,
              type: "3D Video",
              source: "Oreno3D",
            }}
            variant="detail"
            showText={true}
          />
        </div>

        {/* Video Player / Cover Poster */}
        <div className="theme-dark rounded-3xl overflow-hidden bg-[#0a0a0f] ring-1 ring-white/[0.08] shadow-lift">
          <div className="relative aspect-video bg-black">
            {proxiedStreamUrl ? (
              <video
                ref={videoRef}
                key={proxiedStreamUrl}
                src={proxiedStreamUrl}
                poster={data.thumbnail || undefined}
                controls
                playsInline
                autoPlay
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="relative w-full h-full flex items-center justify-center">
                {data.thumbnail ? (
                  <img
                    src={data.thumbnail}
                    alt={data.title}
                    className="w-full h-full object-cover opacity-55"
                  />
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/30 flex flex-col items-center justify-center p-6 text-center gap-3">
                  {streamLoading ? (
                    <>
                      <Loader2 size={32} className="text-violet-400 animate-spin" />
                      <p className="text-xs sm:text-sm text-gray-200 font-medium">
                        Mencoba memuat stream video 3D langsung...
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="w-14 h-14 rounded-full bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center">
                        <Play size={24} className="fill-white text-white ml-0.5" />
                      </div>
                      <p className="text-xs sm:text-sm text-gray-200 max-w-md">
                        {streamChecked
                          ? "Video ini di-host di situs sumber eksternal (Iwara). Kamu bisa langsung putar di tab baru dengan tombol di bawah."
                          : "Siap diputar di situs sumber."}
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                        <a
                          href={data.originalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-primary text-xs sm:text-sm py-2.5 px-5 rounded-full"
                        >
                          <Play size={14} className="fill-current" />
                          <span>Tonton di Iwara</span>
                          <ExternalLink size={13} />
                        </a>
                        <a
                          href={data.externalVideoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md text-white text-xs sm:text-sm font-semibold transition-all"
                        >
                          <span>Buka Halaman Oreno3D</span>
                          <ExternalLink size={13} />
                        </a>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          <ResumePromptBanner
            resumeAt={resumeAt}
            onResume={resumePlayback}
            onDismiss={dismissResume}
          />

          {/* Quality & External Bar */}
          <div className="px-4 py-3 bg-[#101018] border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {streams.length > 0 ? (
                <>
                  <PlayerControlsBar videoRef={videoRef} />
                  <span className="text-gray-400 font-medium">Kualitas:</span>
                  {streams.map((s, idx) => (
                    <button
                      key={`${s.quality}-${idx}`}
                      type="button"
                      onClick={() => setSelectedStreamIdx(idx)}
                      className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                        idx === selectedStreamIdx
                          ? "bg-violet-600 text-white"
                          : "bg-white/10 text-gray-300 hover:text-white"
                      }`}
                    >
                      {s.quality || `Stream ${idx + 1}`}
                    </button>
                  ))}
                  {proxiedStreamUrl && (
                    <a
                      href={proxiedStreamUrl}
                      download={`oreno3d_${data.id}.mp4`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-gray-200 font-semibold"
                    >
                      <Download size={12} /> Unduh
                    </a>
                  )}
                </>
              ) : (
                <span className="text-gray-400">
                  Sumber video: <strong className="text-white">Oreno3D / Iwara</strong>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <a
                href={data.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-violet-300 hover:text-white font-semibold"
              >
                <span>Iwara</span>
                <ExternalLink size={12} />
              </a>
              <span className="text-gray-600">•</span>
              <a
                href={data.externalVideoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-gray-300 hover:text-white font-semibold"
              >
                <span>Oreno3D</span>
                <ExternalLink size={12} />
              </a>
            </div>
          </div>
        </div>

        {/* Title & Meta Info Card */}
        <div className="rounded-3xl bg-surface-50 border border-white/[0.07] p-5 sm:p-6 space-y-5 shadow-soft">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-2 min-w-0">
              <h1 className="font-display font-extrabold text-xl sm:text-2xl text-white leading-snug">
                {data.title}
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-xs text-gray-400">
                <span className="inline-flex items-center gap-1.5 font-semibold text-accent-soft">
                  <User size={14} /> {data.author}
                </span>
                {data.views && data.views !== "0" && (
                  <span className="inline-flex items-center gap-1">
                    <Eye size={13} /> {data.views}
                  </span>
                )}
                {data.likes && data.likes !== "0" && (
                  <span className="inline-flex items-center gap-1 text-rose-400">
                    <Heart size={13} className="fill-current" /> {data.likes}
                  </span>
                )}
              </div>
            </div>
          </div>

          {data.authorComment && (
            <p className="text-xs sm:text-sm text-gray-300 bg-surface-200 border border-white/[0.06] rounded-2xl p-3.5 leading-relaxed">
              {data.authorComment}
            </p>
          )}

          {/* Origins & Characters */}
          {(data.origins?.length > 0 || data.characters?.length > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {data.origins?.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1">
                    <BookOpen size={12} /> Seri / Origin
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {data.origins.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => applyFilterAndGo("origin", o.id, o.name)}
                        className="chip chip-active"
                      >
                        {o.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {data.characters?.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1">
                    <Sparkles size={12} /> Karakter
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {data.characters.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => applyFilterAndGo("character", c.id, c.name)}
                        className="chip"
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tags */}
          {data.tags?.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-white/[0.06]">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1">
                <Tag size={12} /> Tag Video
              </span>
              <div className="flex flex-wrap gap-1.5">
                {data.tags.map((t) => (
                  <button
                    key={t.id || t.name}
                    type="button"
                    onClick={() => applyFilterAndGo("tag", t.id, t.name)}
                    className="chip"
                  >
                    #{t.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Related Videos */}
        {data.related?.length > 0 && (
          <section className="space-y-4 pt-2">
            <h2 className="section-title text-lg sm:text-xl">Video 3D Terkait</h2>
            <div className="video-grid">
              {data.related.map((v) => (
                <MediaCard
                  key={v.id}
                  variant="video"
                  to={`/oreno3d/${encodeURIComponent(v.id)}`}
                  image={v.thumbnail}
                  title={v.title}
                  badge={v.tags?.[0] || "3D MMD"}
                  views={v.views}
                  score={v.likes && v.likes !== "0" ? v.likes : undefined}
                  metaLeft={v.author || "Oreno3D"}
                  metaRight="3D MMD"
                  favItem={{
                    id: `oreno3d-${v.id}`,
                    link: `/oreno3d/${encodeURIComponent(v.id)}`,
                    title: v.title,
                    cover_url: v.thumbnail,
                    type: "3D Video",
                    source: "Oreno3D",
                  }}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
