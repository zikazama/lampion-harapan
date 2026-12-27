// Moderasi dasar untuk menjaga langit tetap ramah:
// tolak tautan eksternal, spam judi online, dan kata kasar berat.

const URL_PATTERN = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|id|xyz|io|co|me|link|site|top|click|vip|bet|slot)\b)/i;

const BLOCKED_TERMS = [
  // spam judi online
  /\bslot\s*gacor\b/i,
  /\bjudi\s*(online|bola|slot)\b/i,
  /\btogel\b/i,
  /\bmaxwin\b/i,
  /\bsitus\s*gacor\b/i,
  /\bdeposit\s*pulsa\b/i,
  /\bpinjol\b/i,
  // kata kasar berat (ID & EN)
  /\b(kontol|memek|ngentot|pepek|bangsat|anjing|asu|jancok|jancuk|bajingan|keparat|perek|pelacur|lonte|babi\s*lu)\b/i,
  /\b(fuck|shit|bitch|cunt|nigger|faggot|porn|bokep)\b/i,
];

export const REPORT_REASONS = [
  { id: "spam", label: "Spam atau iklan" },
  { id: "kasar", label: "Kata kasar atau tidak pantas" },
  { id: "privasi", label: "Berisi data pribadi sensitif" },
  { id: "lainnya", label: "Lainnya" },
];

export function checkModeration(text) {
  const value = String(text || "");
  if (URL_PATTERN.test(value)) {
    return {
      ok: false,
      error: "Demi keamanan bersama, harapan dan nama tidak boleh berisi tautan atau alamat situs.",
    };
  }
  for (const pattern of BLOCKED_TERMS) {
    if (pattern.test(value)) {
      return {
        ok: false,
        error: "Kalimatmu mengandung kata yang kurang pantas. Coba ubah dengan bahasa yang lebih ramah ya.",
      };
    }
  }
  return { ok: true };
}

export function escapeRegex(str) {
  return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
