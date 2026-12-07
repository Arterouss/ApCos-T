import { useState, useCallback } from "react";
import { getRule34Posts } from "../services/rule34Service";
import { filterBlockedItems } from "../utils/contentFilter";
import {
  usePersistentState,
  getCachedFeed,
  setCachedFeed,
  resetScrollFor,
} from "./usePersistentState";

export const useRule34Posts = () => {
  const initialCache = getCachedFeed("rule34_posts");
  const [posts, setPosts] = useState(() => initialCache?.posts || []);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = usePersistentState("rule34_posts_page", 0);
  const [hasMore, setHasMore] = useState(() => initialCache?.hasMore ?? true);
  const [currentTag, setCurrentTag] = usePersistentState("rule34_posts_tag", "");

  const loadPosts = useCallback(async (pageNum, tags) => {
    setLoading(true);
    try {
      const rawPosts = await getRule34Posts(pageNum, tags);
      const newPosts = filterBlockedItems(rawPosts || []);
      if (!newPosts || newPosts.length === 0) {
        setHasMore(false);
        if (pageNum === 0) {
          setPosts([]);
          setCachedFeed("rule34_posts", { tag: tags, page: 0, hasMore: false, posts: [] });
        }
      } else {
        setPosts((prev) => {
          const updated = pageNum === 0 ? newPosts : [...prev, ...newPosts];
          setCachedFeed("rule34_posts", {
            tag: tags,
            page: pageNum,
            hasMore: true,
            posts: updated,
          });
          return updated;
        });
      }
    } catch (error) {
      console.error("Failed to load posts", error);
    } finally {
      setLoading(false);
    }
  }, []);

  const searchPosts = useCallback(
    (tag) => {
      setCurrentTag(tag);
      setPage(0);
      setHasMore(true);
      resetScrollFor("rule34");
      loadPosts(0, tag);
    },
    [loadPosts, setCurrentTag, setPage],
  );

  const loadMore = useCallback(() => {
    if (!hasMore || loading) return;
    const nextPage = page + 1;
    setPage(nextPage);
    loadPosts(nextPage, currentTag);
  }, [page, currentTag, loadPosts, hasMore, loading, setPage]);

  // Initial load helper if needed, or consumer can use useEffect to call searchPosts('')

  return {
    posts,
    loading,
    hasMore,
    loadMore,
    searchPosts,
    currentTag,
    setPosts, // Expose setPosts if manual manipulation is needed, though usually not recommended
  };
};
