import axios from "axios";

export async function getReelsFeed(source = "all") {
  const res = await axios.get(`/api/reels/feed?source=${encodeURIComponent(source)}&t=${Date.now()}`);
  if (res.data?.success) {
    return res.data.items || [];
  }
  return [];
}
