export function getZenRowsApiKey() {
  const key = String(process.env.ZENROWS_API_KEY || "").trim();
  if (!key) {
    throw new Error(
      "ZENROWS_API_KEY belum diatur di Environment Variable (.env / Vercel)."
    );
  }
  return key;
}

export function buildZenRowsUrl(targetUrl, params = {}) {
  const key = getZenRowsApiKey();
  const qs = new URLSearchParams({ apikey: key, ...params, url: targetUrl });
  return `https://api.zenrows.com/v1/?${qs.toString()}`;
}
