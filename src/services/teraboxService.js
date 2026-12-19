import axios from "axios";

const COOKIE_STORAGE_KEY = "apicos_terabox_cookie";
const HISTORY_STORAGE_KEY = "apicos_terabox_history";

export const getSavedTeraBoxCookie = () => {
  try {
    return localStorage.getItem(COOKIE_STORAGE_KEY) || "";
  } catch {
    return "";
  }
};

export const saveTeraBoxCookie = (cookie) => {
  try {
    const val = String(cookie || "").trim();
    if (val) localStorage.setItem(COOKIE_STORAGE_KEY, val);
    else localStorage.removeItem(COOKIE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
};

export const getTeraBoxHistory = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
};

export const addTeraBoxHistory = (entry) => {
  try {
    const list = getTeraBoxHistory().filter((item) => item.url !== entry.url);
    const next = [
      {
        url: entry.url,
        title: entry.title || entry.url,
        count: entry.count || 0,
        savedAt: Date.now(),
      },
      ...list,
    ].slice(0, 15);
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
};

export const removeTeraBoxHistory = (url) => {
  try {
    const next = getTeraBoxHistory().filter((item) => item.url !== url);
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
};

const buildHeaders = (customCookie) => {
  const cookie = (customCookie ?? getSavedTeraBoxCookie()).trim();
  return cookie ? { "x-terabox-cookie": cookie } : {};
};

export const resolveTeraBoxLink = async ({ url, pwd = "", dir = "", cookie } = {}) => {
  const res = await axios.post(
    "/api/terabox/resolve",
    { url, pwd, dir },
    { headers: buildHeaders(cookie) }
  );
  return res.data;
};

export const fetchTeraBoxStreams = async (payload, cookie) => {
  const res = await axios.post("/api/terabox/stream", payload, {
    headers: buildHeaders(cookie),
  });
  return res.data;
};
