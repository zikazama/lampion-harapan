const rawSiteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "https://lampion-harapan.vercel.app");

export const SITE_URL = rawSiteUrl.replace(/\/+$/, "");

export const SITE_NAME = "Lampion Harapan";
export const SITE_DESCRIPTION =
  "Tulis harapanmu, terbangkan lampionnya, dan lihat harapan orang lain melayang di langit yang sama.";

export function formatShareCaption(wish, link = "") {
  const name = wish?.name || "Seseorang";
  const text = String(wish?.text || "").trim();
  const base = `Lihat lampion harapan dari ${name}: "${text}"`;
  return link ? `${base}\n${link}` : base;
}
