import axios from "axios";

const API_BASE = "/api/iwara";

export const getIwaraList = async ({
  page = 1,
  sort = "trending",
  rating = "all",
  search = "",
  tag = "",
} = {}) => {
  const params = new URLSearchParams();
  params.set("page", String(page));
  if (sort) params.set("sort", sort);
  if (rating && rating !== "all") params.set("rating", rating);
  if (search) params.set("search", search);
  if (tag) params.set("tag", tag);

  const res = await axios.get(`${API_BASE}/list?${params.toString()}`);
  return res.data;
};

export const getIwaraDetail = async (id) => {
  const res = await axios.get(`${API_BASE}/detail?id=${encodeURIComponent(id)}`);
  return res.data;
};
