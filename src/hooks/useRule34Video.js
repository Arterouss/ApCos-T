import { useState, useCallback } from "react";
import { filterBlockedItems } from "../utils/contentFilter";
import {
  usePersistentState,
  getCachedFeed,
  setCachedFeed,
  resetScrollFor,
} from "./usePersistentState";

const API_BASE = "http://localhost:3001/api/rule34video";

export const useRule34Video = () => {
  const initialCache = getCachedFeed("rule34_videos");
  const [videos, setVideos] = useState(() => initialCache?.videos || []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hasMore, setHasMore] = useState(() => initialCache?.hasMore ?? true);
  const [page, setPage] = usePersistentState("rule34_video_page", 1);
  const [currentSearch, setCurrentSearch] = usePersistentState("rule34_video_search", "");

  const searchVideos = useCallback(async (query = "") => {
    try {
      setLoading(true);
      setError(null);
      setPage(1);
      setCurrentSearch(query);
      resetScrollFor("rule34");

      const res = await fetch(`${API_BASE}/list?page=1&search=${encodeURIComponent(query)}`);
      if (!res.ok) throw new Error("Failed to fetch videos");
      
      const data = await res.json();
      const filtered = filterBlockedItems(data.videos || []);
      setVideos(filtered);
      setHasMore(data.hasMore);
      setCachedFeed("rule34_videos", {
        search: query,
        page: 1,
        hasMore: data.hasMore,
        videos: filtered,
      });
    } catch (err) {
      setError(err.message);
      setVideos([]);
    } finally {
      setLoading(false);
    }
  }, [setPage, setCurrentSearch]);

  const goToPage = useCallback(async (newPage) => {
    if (loading) return;
    
    try {
      setLoading(true);
      
      const res = await fetch(`${API_BASE}/list?page=${newPage}&search=${encodeURIComponent(currentSearch)}`);
      if (!res.ok) throw new Error("Failed to fetch videos");
      
      const data = await res.json();
      
      const filtered = filterBlockedItems(data.videos || []);
      setVideos(filtered);
      setHasMore(data.hasMore);
      setPage(newPage);
      setCachedFeed("rule34_videos", {
        search: currentSearch,
        page: newPage,
        hasMore: data.hasMore,
        videos: filtered,
      });
      
      // Scroll to top
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [currentSearch, loading, setPage]);

  const getVideoDetail = useCallback(async (slug) => {
    try {
      const res = await fetch(`${API_BASE}/detail?slug=${encodeURIComponent(slug)}`);
      if (!res.ok) throw new Error("Failed to fetch video detail");
      return await res.json();
    } catch (err) {
      console.error(err);
      return null;
    }
  }, []);

  return {
    videos,
    loading,
    error,
    hasMore,
    searchVideos,
    goToPage,
    getVideoDetail,
    currentSearch,
    page
  };
};
