const rawSiteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "https://lampion-harapan.vercel.app");

export const SITE_URL = rawSiteUrl.replace(/\/+$/, "");

export const SITE_NAME = "Lampion Harapan";
export const SITE_DESCRIPTION =
  "Tulis harapanmu, terbangkan lampionnya, dan lihat harapan orang lain melayang di langit yang sama.";

export const AUTHOR_NAME = "Fauzi";
export const AUTHOR_URL = "https://github.com/zikazama";
export const REPO_URL = "https://github.com/zikazama/lampion-harapan";

export function formatShareCaption(wish, link = "") {
  const name = wish?.name || "Seseorang";
  const text = String(wish?.text || "").trim();
  const base = `Lihat lampion harapan dari ${name}: "${text}"`;
  return link ? `${base}\n${link}` : base;
}

export const DELETE_WINDOW_MINUTES = 20;
export const DELETE_WINDOW_MS = DELETE_WINDOW_MINUTES * 60 * 1000;

export function getDeleteWindowRemainingMs(createdAt, now = Date.now()) {
  const createdMs = new Date(createdAt).getTime();
  if (!Number.isFinite(createdMs)) return 0;
  return Math.max(0, DELETE_WINDOW_MS - (now - createdMs));
}

export function canDeleteWish(createdAt, now = Date.now()) {
  const createdMs = new Date(createdAt).getTime();
  if (!Number.isFinite(createdMs)) return false;
  return now - createdMs <= DELETE_WINDOW_MS;
}
