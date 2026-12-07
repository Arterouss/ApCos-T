import axios from "axios";

export async function getJavtifulList({
  page = 1,
  search = "",
  sort = "popular_week",
  category = "",
} = {}) {
  const params = new URLSearchParams();
  params.set("page", page);
  if (search) params.set("search", search);
  if (sort) params.set("sort", sort);
  if (category) params.set("category", category);

  const res = await axios.get(`/api/javtiful/list?${params.toString()}`);
  return res.data;
}

export async function getJavtifulDetail(slug) {
  const res = await axios.get(`/api/javtiful/detail?slug=${encodeURIComponent(slug)}`);
  if (res.data?.success) {
    return res.data.data;
  }
  throw new Error(res.data?.error || "Gagal memuat detail video Javtiful.");
}
