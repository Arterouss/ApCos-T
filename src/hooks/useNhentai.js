import { useState, useCallback } from "react";
import { fetchNhentaiGalleries, fetchNhentaiDetail } from "../services/nhentaiService";
import { filterBlockedItems } from "../utils/contentFilter";
import {
  usePersistentState,
  getCachedFeed,
  setCachedFeed,
  resetScrollFor,
} from "./usePersistentState";

export const useNhentai = () => {
  const initialCache = getCachedFeed("nhentai");
  const [galleries, setGalleries] = useState(() => initialCache?.galleries || []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hasMore, setHasMore] = useState(() => initialCache?.hasMore ?? true);
  const [page, setPage] = usePersistentState("nhentai_page", 1);
  const [currentSearch, setCurrentSearch] = usePersistentState("nhentai_search", "");
  const [currentSort, setCurrentSort] = usePersistentState("nhentai_sort", "");

  const searchGalleries = useCallback(async (query = "", sort = "") => {
    try {
      setLoading(true);
      setError(null);
      setPage(1);
      setCurrentSearch(query);
      setCurrentSort(sort);
      resetScrollFor("nhentai");

      const data = await fetchNhentaiGalleries(1, query, sort);
      const rawList = data.result || data.data || [];
      const filtered = filterBlockedItems(rawList);
      const nextHasMore = data.num_pages > 1;
      setGalleries(filtered);
      setHasMore(nextHasMore);
      setCachedFeed("nhentai", {
        page: 1,
        currentSearch: query,
        currentSort: sort,
        galleries: filtered,
        hasMore: nextHasMore,
      });
    } catch (err) {
      setError(err.message);
      setGalleries([]);
    } finally {
      setLoading(false);
    }
  }, [setPage, setCurrentSearch, setCurrentSort]);

  const goToPage = useCallback(async (newPage) => {
    if (loading) return;
    
    try {
      setLoading(true);
      
      const data = await fetchNhentaiGalleries(newPage, currentSearch, currentSort);
      const rawList = data.result || data.data || [];
      const filtered = filterBlockedItems(rawList);
      const nextHasMore = newPage < data.num_pages;
      setGalleries(filtered);
      setHasMore(nextHasMore);
      setPage(newPage);
      setCachedFeed("nhentai", {
        page: newPage,
        currentSearch,
        currentSort,
        galleries: filtered,
        hasMore: nextHasMore,
      });
      
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [currentSearch, currentSort, loading, setPage]);

  const getGalleryDetail = useCallback(async (id) => {
    try {
      return await fetchNhentaiDetail(id);
    } catch (err) {
      console.error(err);
      return null;
    }
  }, []);

  return {
    galleries,
    loading,
    error,
    hasMore,
    searchGalleries,
    goToPage,
    getGalleryDetail,
    currentSearch,
    currentSort,
    page
  };
};
