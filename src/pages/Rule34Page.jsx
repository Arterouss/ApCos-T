import React, { useEffect, useState } from "react";
import { getRule34Tags } from "../services/rule34Service";
import { Video, Image as ImageIcon, Sparkles } from "lucide-react";
import { useRule34Posts } from "../hooks/useRule34Posts";
import PostCard from "../components/Rule34/PostCard";
import MediaViewer from "../components/Rule34/MediaViewer";
import SearchBar from "../components/Rule34/SearchBar";
import TagList from "../components/Rule34/TagList";
import CategoryChips from "../components/Rule34/CategoryChips";
import { useRule34Video } from "../hooks/useRule34Video";
import Rule34VideoCard from "../components/Rule34/Rule34VideoCard";
import Rule34VideoViewer from "../components/Rule34/Rule34VideoViewer";
import {
  CatalogHeader,
  MediaSkeletonGrid,
  CatalogPagination,
} from "../components/ui/CatalogKit";
import { useModalBack } from "../hooks/useModalBack";
import { filterBlockedTags } from "../utils/contentFilter";
import {
  usePersistentState,
  useScrollRestoration,
  getCachedFeed,
} from "../hooks/usePersistentState";

export default function Rule34Page() {
  const [mode, setMode] = usePersistentState("rule34_mode", "images");

  const { posts, loading, hasMore, loadMore, searchPosts, currentTag } =
    useRule34Posts();
  const [tagsList, setTagsList] = useState([]);
  const [selectedPost, setSelectedPost] = useState(null);

  const {
    videos,
    loading: videoLoading,
    hasMore: videoHasMore,
    page: videoPage,
    goToPage: videoGoToPage,
    searchVideos,
    currentSearch: videoSearch,
  } = useRule34Video();
  const [selectedVideo, setSelectedVideo] = useState(null);

  const activeModal = !!selectedPost || !!selectedVideo;
  const closeActiveModal = () => {
    if (selectedPost) setSelectedPost(null);
    if (selectedVideo) setSelectedVideo(null);
  };
  useModalBack(activeModal, closeActiveModal);

  useScrollRestoration("rule34", mode === "images" ? !loading : !videoLoading);

  useEffect(() => {
    let isMounted = true;
    getRule34Tags(15)
      .then((t) => {
        if (isMounted) setTagsList(filterBlockedTags(t));
      })
      .catch((e) => console.error("Failed to load tags", e));

    if (!getCachedFeed("rule34_posts")?.posts?.length) {
      searchPosts(currentTag || "");
    }
    if (!getCachedFeed("rule34_videos")?.videos?.length) {
      searchVideos(videoSearch || "");
    }

    const params = new URLSearchParams(window.location.search);
    const videoSlug = params.get("video");
    const postId = params.get("id");
    if (videoSlug) {
      setSelectedVideo({ slug: videoSlug, title: "Video Rule34" });
    } else if (postId) {
      fetch(`/api/rule34/post/${postId}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((post) => {
          if (isMounted && post && post.id) setSelectedPost(post);
        })
        .catch(console.error);
    }

    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isBusy = mode === "images" ? loading : videoLoading;
  const isEmpty = mode === "images" ? posts.length === 0 : videos.length === 0;

  return (
    <div className="min-h-screen text-white pt-5 md:pt-7 px-4 sm:px-6 lg:px-8 pb-24">
      {selectedPost && (
        <MediaViewer
          post={selectedPost}
          onClose={() => setSelectedPost(null)}
          onTagClick={(tag) => {
            setMode("images");
            searchPosts(tag);
          }}
        />
      )}
      {selectedVideo && (
        <Rule34VideoViewer
          video={selectedVideo}
          onClose={() => setSelectedVideo(null)}
        />
      )}

      <div className="max-w-7xl mx-auto">
        <CatalogHeader
          badge={mode === "images" ? "Booru Masonry" : "3D & Anime Video"}
          icon={mode === "images" ? ImageIcon : Video}
          title="Rule34 Vault"
          subtitle={
            mode === "images"
              ? "Ilustrasi anime, manga, & render komunitas dalam tata letak masonry fleksibel."
              : "Katalog video animasi komunitas dalam kartu landscape 16:9."
          }
          actionsSlot={
            <div className="inline-flex items-center p-1 rounded-2xl bg-surface-200 border border-white/[0.08] self-start">
              <button
                type="button"
                onClick={() => setMode("images")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  mode === "images"
                    ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-[#fff] shadow-accent"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                <ImageIcon size={14} />
                <span>Foto (Masonry)</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("videos")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  mode === "videos"
                    ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-[#fff] shadow-accent"
                    : "text-gray-400 hover:text-white"
                }`}
              >
                <Video size={14} />
                <span>Video (Landscape)</span>
              </button>
            </div>
          }
        >
          <div className="space-y-3">
            <SearchBar
              onSearch={mode === "images" ? searchPosts : searchVideos}
              initialValue={mode === "images" ? currentTag : videoSearch}
            />
            {mode === "images" && (
              <div className="space-y-2.5">
                <CategoryChips onTagClick={searchPosts} />
                <TagList tags={tagsList} onTagClick={searchPosts} />
              </div>
            )}
          </div>
        </CatalogHeader>

        {isBusy && isEmpty ? (
          <MediaSkeletonGrid
            variant={mode === "images" ? "masonry" : "video"}
            count={12}
          />
        ) : isEmpty ? (
          <div className="py-20 text-center media-card rounded-3xl p-8 max-w-md mx-auto">
            <Sparkles className="text-gray-500 mx-auto mb-3" size={36} />
            <h3 className="text-sm font-bold text-white mb-1">Tidak Ada Hasil</h3>
            <p className="text-xs text-gray-400">
              Coba sesuaikan kata kunci atau pilih tag lain.
            </p>
          </div>
        ) : mode === "images" ? (
          <>
            <div className="masonry-grid">
              {posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  onClick={setSelectedPost}
                />
              ))}
            </div>

            {hasMore && (
              <div className="text-center pt-10">
                <button
                  type="button"
                  disabled={loading}
                  onClick={loadMore}
                  className="btn-primary px-7 py-3 rounded-full text-xs sm:text-sm disabled:opacity-50"
                >
                  {loading ? "Memuat..." : "Muat Lebih Banyak Gambar"}
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="video-grid">
              {videos.map((video) => (
                <Rule34VideoCard
                  key={video.id || video.slug}
                  video={video}
                  onClick={setSelectedVideo}
                />
              ))}
            </div>

            <CatalogPagination
              page={videoPage}
              hasMore={videoHasMore}
              loading={videoLoading}
              onPageChange={(next) => videoGoToPage(Math.max(1, next))}
            />
          </>
        )}
      </div>
    </div>
  );
}
