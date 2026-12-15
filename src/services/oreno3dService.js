import axios from "axios";

const API_BASE = "/api/oreno3d";

export const getOreno3dList = async ({
  page = 1,
  sort = "hot",
  search = "",
  tag = "",
  character = "",
  origin = "",
} = {}) => {
  const params = new URLSearchParams();
  params.set("page", String(page));
  if (sort) params.set("sort", sort);
  if (search) params.set("search", search);
  if (tag) params.set("tag", tag);
  if (character) params.set("character", character);
  if (origin) params.set("origin", origin);

  const res = await axios.get(`${API_BASE}/list?${params.toString()}`);
  return res.data;
};

export const getOreno3dDetail = async (id) => {
  const res = await axios.get(`${API_BASE}/detail?id=${encodeURIComponent(id)}`);
  return res.data;
};

export const getOreno3dStream = async (iwaraId) => {
  const res = await axios.get(`${API_BASE}/stream?iwaraId=${encodeURIComponent(iwaraId)}`);
  return res.data;
};
