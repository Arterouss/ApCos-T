import React, { useEffect, useState } from "react";
import { X, Play, Loader2, Tag, Heart } from "lucide-react";
import { useRule34Video } from "../../hooks/useRule34Video";
import { useFavorites } from "../../hooks/useFavorites";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";

export default function Rule34VideoViewer({ video, onClose }) {
  const { getVideoDetail } = useRule34Video();
  const { isFavorite, toggleFavorite } = useFavorites();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);

  useBodyScrollLock(Boolean(video));

  useEffect(() => {
    if (!video) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [video, onClose]);

  useEffect(() => {
    let isMounted = true;
    const fetchDetail = async () => {
      setLoading(true);
      const res = await getVideoDetail(video.slug);
      if (isMounted && res) {
        setDetail(res);
      }
      if (isMounted) {
        setLoading(false);
      }
    };
    
    fetchDetail();

    return () => {
      isMounted = false;
    };
  }, [video, getVideoDetail]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pemutar video Rule34"
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 overscroll-contain"
    >
      {/* Close Button */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup"
        title="Tutup (Esc)"
        className="absolute top-4 right-4 p-2 bg-white/10 hover:bg-red-500/80 text-white rounded-full backdrop-blur-md transition-all z-50 cursor-pointer"
      >
        <X size={24} />
      </button>

      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl bg-neutral-900 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="p-4 border-b border-white/10 shrink-0 flex items-center justify-between gap-4">
          <h2 className="text-xl md:text-2xl font-bold text-white line-clamp-1">
            {detail?.title || video.title}
          </h2>
          <button
            onClick={() => toggleFavorite({
              id: video.slug,
              link: `/rule34`, // User has to search for it, or we could just link to /rule34
              title: detail?.title || video.title,
              cover_url: video.thumbnail_url || null,
              type: "R34 Video",
              source: "Rule34"
            })}
            className={`p-2 rounded-full flex-shrink-0 transition-all ${
              isFavorite(video.slug)
                ? "bg-violet-600 text-white shadow-lg shadow-violet-600/30"
                : "bg-white/5 text-gray-400 hover:bg-white/10 hover:text-violet-400"
            }`}
          >
            <Heart size={20} className={isFavorite(video.slug) ? "fill-white" : ""} />
          </button>
        </div>

        {/* Video Player Area */}
        <div className="relative w-full bg-black aspect-video flex items-center justify-center shrink-0">
          {loading ? (
            <div className="flex flex-col items-center justify-center text-violet-500">
              <Loader2 size={48} className="animate-spin mb-4" />
              <p className="text-sm font-medium animate-pulse text-gray-300">
                Memuat Video Detail...
              </p>
            </div>
          ) : detail?.video_url ? (
            <video
              src={detail.video_url}
              controls
              autoPlay
              className="w-full h-full object-contain"
            />
          ) : detail?.iframe_url ? (
            <iframe
              src={detail.iframe_url}
              className="w-full h-full"
              frameBorder="0"
              allowFullScreen
            ></iframe>
          ) : (
            <div className="text-red-400">
              Gagal memuat sumber video. Video mungkin dihapus atau butuh bypass Cloudflare di backend.
            </div>
          )}
        </div>

        {/* Tags & Info Area */}
        <div className="p-4 overflow-y-auto overscroll-contain custom-scrollbar">
          {!loading && detail && detail.tags && detail.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <div className="w-full flex items-center gap-2 text-gray-400 mb-2">
                <Tag size={16} />
                <span className="text-sm font-semibold uppercase tracking-wider">Tags</span>
              </div>
              {detail.tags.map((tag, idx) => (
                <span
                  key={idx}
                  className="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-sm text-gray-300 hover:bg-violet-600/20 hover:text-white transition-colors cursor-pointer"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
