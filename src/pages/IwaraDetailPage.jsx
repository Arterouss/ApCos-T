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
  Download,
  Loader2,
  Film,
  Calendar,
  Lock,
} from "lucide-react";
import { getIwaraDetail } from "../services/iwaraService";
import FavoriteButton from "../components/FavoriteButton";
import MediaCard from "../components/ui/MediaCard";
import { usePersistentState } from "../hooks/usePersistentState";
import { recordWatchHistory } from "../hooks/useWatchHistory";
import PlayerControlsBar, {
  useVideoShortcuts,
  useVideoResume,
  ResumePromptBanner,
} from "../components/ui/PlayerControlsBar";

const getYoutubeEmbedUrl = (embedUrl) => {
  if (!embedUrl) return null;
  const match = String(embedUrl).match(/(?:youtu\.be\/|v=|embed\/)([A-Za-z0-9_-]{6,})/);
  return match ? `https://www.youtube.com/embed/${match[1]}?autoplay=1` : null;
};

export default function IwaraDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [, setSavedTag] = usePersistentState("iwara_tag", "");
  const [, setSavedPage] = usePersistentState("iwara_page", 1);
  const [, setSavedSearch] = usePersistentState("iwara_search", "");

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedStreamIdx, setSelectedStreamIdx] = useState(0);
  const videoRef = useRef(null);
  useVideoShortcuts(videoRef, Boolean(data));
  const { resumeAt, resumePlayback, dismissResume } = useVideoResume(
    videoRef,
    data?.id ? `iwara-${data.id}` : null,
    Boolean((data?.rawVideoUrls || []).length > 0)
  );

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      setSelectedStreamIdx(0);
      try {
        const detail = await getIwaraDetail(id);
        if (active) {
          setData(detail);
          recordWatchHistory({
            id: `iwara-${detail.id}`,
            link: `/iwara/${encodeURIComponent(detail.id)}`,
            title: detail.title,
            cover_url: detail.thumbnail,
            type: "3D Video",
            source: "Iwara",
          });
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.error || err.message || "Gagal memuat video Iwara.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    if (id) load();
    return () => {
      active = false;
    };
  }, [id]);

  const applyTagAndGo = (tag) => {
    setSavedSearch("");
    setSavedTag(tag);
    setSavedPage(1);
    navigate("/iwara");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-gray-400">
        <Loader2 size={32} className="text-accent animate-spin" />
        <p className="text-xs font-mono uppercase tracking-widest">Memuat Video Iwara...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center space-y-4">
        <Film size={40} className="text-rose-400" />
        <p className="text-sm text-gray-300">{error || "Video tidak ditemukan."}</p>
        <Link to="/iwara" className="btn-primary text-xs">
          Kembali ke Iwara
        </Link>
      </div>
    );
  }

  const streams = data.rawVideoUrls || [];
  const activeStream = streams[selectedStreamIdx];
  const proxiedStreamUrl = activeStream
    ? `/api/proxy?url=${encodeURIComponent(activeStream.url)}&referer=${encodeURIComponent(
        activeStream.referer || "https://www.iwara.tv/"
      )}`
    : null;
  const proxiedDownloadUrl = activeStream?.downloadUrl
    ? `/api/proxy?url=${encodeURIComponent(activeStream.downloadUrl)}&referer=${encodeURIComponent(
        activeStream.referer || "https://www.iwara.tv/"
      )}`
    : proxiedStreamUrl;

  const ytEmbed = !proxiedStreamUrl ? getYoutubeEmbedUrl(data.embedUrl) : null;

  return (
    <div className="min-h-screen text-white pb-24 pt-4 md:pt-7 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Action Row */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate("/iwara")}
            className="btn-ghost text-xs sm:text-sm py-2 px-3.5"
          >
            <ArrowLeft size={16} />
            <span>Kembali ke Iwara</span>
          </button>

          <FavoriteButton
            item={{
              id: `iwara-${data.id}`,
              link: `/iwara/${encodeURIComponent(data.id)}`,
              title: data.title,
              cover_url: data.thumbnail,
              type: "3D Video",
              source: "Iwara",
            }}
            variant="detail"
            showText={true}
          />
        </div>

        {/* Video Player / Fallback */}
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
            ) : ytEmbed ? (
              <iframe
                src={ytEmbed}
                title={data.title}
                className="w-full h-full border-0"
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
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
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/30 flex flex-col items-center justify-center p-6 text-center gap-3">
                  <div className="w-14 h-14 rounded-full bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center">
                    {data.privateVideo ? (
                      <Lock size={22} className="text-amber-300" />
                    ) : (
                      <Play size={24} className="fill-white text-white ml-0.5" />
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-gray-200 max-w-md">
                    {data.privateVideo
                      ? "Video ini berstatus privat / memerlukan login akun Iwara untuk stream langsung."
                      : "Stream video tidak tersedia melalui proxy saat ini. Kamu bisa menontonnya langsung di Iwara."}
                  </p>
                  <a
                    href={data.externalVideoUrl || data.originalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary text-xs sm:text-sm py-2.5 px-5 rounded-full"
                  >
                    <Play size={14} className="fill-current" />
                    <span>Tonton di Iwara</span>
                    <ExternalLink size={13} />
                  </a>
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
                  {proxiedDownloadUrl && (
                    <a
                      href={proxiedDownloadUrl}
                      download={`iwara_${data.id}.mp4`}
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
                  Sumber video: <strong className="text-white">Iwara.tv</strong>
                </span>
              )}
            </div>

            <a
              href={data.externalVideoUrl || data.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-violet-300 hover:text-white font-semibold"
            >
              <span>Buka di Iwara</span>
              <ExternalLink size={12} />
            </a>
          </div>
        </div>

        {/* Title & Meta Info Card */}
        <div className="rounded-3xl bg-surface-50 border border-white/[0.07] p-5 sm:p-6 space-y-5 shadow-soft">
          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {data.rating && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold uppercase tracking-wider border ${
                    data.rating === "ecchi"
                      ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                      : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                  }`}
                >
                  {data.rating === "ecchi" ? "R-18" : "General"}
                </span>
              )}
              {data.duration && (
                <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-white/[0.06] text-gray-300">
                  {data.duration}
                </span>
              )}
            </div>

            <h1 className="font-display font-extrabold text-xl sm:text-2xl text-white leading-snug">
              {data.title}
            </h1>

            <div className="flex flex-wrap items-center gap-3 text-xs text-gray-400">
              <span className="inline-flex items-center gap-2 font-semibold text-accent-soft">
                {data.authorAvatar ? (
                  <img
                    src={data.authorAvatar}
                    alt={data.author}
                    className="w-5 h-5 rounded-full object-cover"
                  />
                ) : (
                  <User size={14} />
                )}
                {data.author || "Iwara Creator"}
              </span>
              {data.views > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Eye size={13} /> {Number(data.views).toLocaleString()}
                </span>
              )}
              {data.likes > 0 && (
                <span className="inline-flex items-center gap-1 text-rose-400">
                  <Heart size={13} className="fill-current" /> {Number(data.likes).toLocaleString()}
                </span>
              )}
              {data.date && (
                <span className="inline-flex items-center gap-1">
                  <Calendar size={13} /> {data.date}
                </span>
              )}
            </div>
          </div>

          {data.description && (
            <p className="text-xs sm:text-sm text-gray-300 bg-surface-200 border border-white/[0.06] rounded-2xl p-3.5 leading-relaxed whitespace-pre-line">
              {data.description}
            </p>
          )}

          {data.tags?.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-white/[0.06]">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1">
                <Tag size={12} /> Tag Video
              </span>
              <div className="flex flex-wrap gap-1.5">
                {data.tags.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => applyTagAndGo(t)}
                    className="chip"
                  >
                    #{t}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Related Videos */}
        {data.related?.length > 0 && (
          <section className="space-y-4 pt-2">
            <h2 className="section-title text-lg sm:text-xl">Video Terkait di Iwara</h2>
            <div className="video-grid">
              {data.related.map((v) => (
                <MediaCard
                  key={v.id}
                  variant="video"
                  to={`/iwara/${encodeURIComponent(v.id)}`}
                  image={v.thumbnail}
                  title={v.title}
                  badge={v.rating === "ecchi" ? "R-18" : v.tags?.[0] || "Iwara"}
                  duration={v.duration}
                  views={v.views}
                  score={v.likes || undefined}
                  metaLeft={v.author || "Iwara"}
                  metaRight={v.date || "Iwara"}
                  favItem={{
                    id: `iwara-${v.id}`,
                    link: `/iwara/${encodeURIComponent(v.id)}`,
                    title: v.title,
                    cover_url: v.thumbnail,
                    type: "3D Video",
                    source: "Iwara",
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
