import React, { useEffect } from "react";
import { X, Image as ImageIcon, Download, Heart } from "lucide-react";
import { useFavorites } from "../../hooks/useFavorites";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";

export default function MediaViewer({ post, onClose, onTagClick }) {
  const { isFavorite, toggleFavorite } = useFavorites();
  useBodyScrollLock(Boolean(post));

  useEffect(() => {
    if (!post) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [post, onClose]);

  if (!post) return null;

  const isVideo =
    post.file_url.endsWith(".mp4") ||
    post.file_url.endsWith(".webm") ||
    post.tags.includes("video");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Penampil media"
      onClick={onClose}
      className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-2xl flex items-center justify-center p-4 overscroll-contain"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup"
        title="Tutup (Esc)"
        className="absolute top-4 right-4 z-10 p-2 bg-white/10 hover:bg-red-500/80 rounded-full text-white transition-colors backdrop-blur-md cursor-pointer"
      >
        <X size={24} />
      </button>

      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-6xl w-full max-h-[90vh] flex flex-col items-center p-1 overflow-y-auto overscroll-contain"
      >
        {isVideo ? (
          <video
            src={post.file_url}
            poster={post.sample_url || post.preview_url}
            controls
            autoPlay
            loop
            referrerPolicy="no-referrer"
            className="max-h-[80vh] min-h-[50vh] w-full rounded-2xl shadow-2xl bg-black border border-white/10 shrink-0"
          />
        ) : (
          <img
            src={post.file_url}
            referrerPolicy="no-referrer"
            alt="Content"
            className="max-h-[80vh] min-h-[50vh] w-full object-contain rounded-2xl shadow-2xl border border-white/10 shrink-0"
          />
        )}

        <div className="mt-6 w-full flex flex-col md:flex-row justify-between items-start gap-4 text-gray-300 bg-black/40 backdrop-blur-xl p-4 rounded-xl border border-white/5">
          <div className="flex flex-wrap gap-2 flex-1">
            {post.tags
              .split(" ")
              .slice(0, 15)
              .map((tag) => (
                <button
                  key={tag}
                  onClick={() => {
                    onClose();
                    onTagClick(tag);
                  }}
                  className="text-xs bg-white/5 hover:bg-violet-600 text-gray-300 hover:text-white px-3 py-1.5 rounded-full cursor-pointer transition-all border border-white/5"
                >
                  {tag}
                </button>
              ))}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => toggleFavorite({
                id: post.id,
                link: `/rule34?tag=${encodeURIComponent(post.tags.split(" ")[0])}`, // Best effort fallback link
                title: `Rule34 Image #${post.id}`,
                cover_url: post.sample_url || post.preview_url || post.file_url,
                type: "R34 Image",
                source: "Rule34"
              })}
              className={`flex items-center justify-center p-3 rounded-xl transition-all font-bold text-sm ${
                isFavorite(post.id)
                  ? "bg-violet-600 text-white shadow-lg shadow-violet-600/30"
                  : "bg-white/5 text-gray-400 hover:bg-white/10 hover:text-violet-400 border border-white/10"
              }`}
            >
              <Heart size={20} className={isFavorite(post.id) ? "fill-white" : ""} />
            </button>
            <a
              href={post.file_url}
              target="_blank"
              rel="noreferrer"
              className="bg-blue-600/80 hover:bg-blue-600 px-4 py-2 rounded-lg text-white font-medium text-sm flex items-center gap-2 backdrop-blur-sm transition-colors"
            >
              <ImageIcon size={16} /> Source
            </a>
            <a
              href={post.file_url}
              download
              target="_blank"
              referrerPolicy="no-referrer"
              className="flex items-center gap-2 bg-emerald-600/80 hover:bg-emerald-600 px-4 py-2 rounded-lg text-white font-medium text-sm backdrop-blur-sm transition-colors"
            >
              <Download size={16} /> Download
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
