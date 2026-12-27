import crypto from "crypto";

// Identitas pengunjung unik per browser (cookie HttpOnly acak + hash SHA-256 bergaram).
// Catatan: browser/website tidak bisa membaca MAC address perangkat karena diblokir
// oleh sandbox browser dan protokol jaringan HTTPS/TCP-IP.

export const VISITOR_COOKIE_NAME = "lampion_vid";
export const VISITOR_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 tahun
const VISITOR_ID_RE = /^[a-f0-9]{32}$/;

function getSalt() {
  return process.env.RATE_LIMIT_SALT || process.env.MONGODB_DB || "lampion-harapan";
}

export function generateVisitorId() {
  return crypto.randomBytes(16).toString("hex");
}

export function hashVisitor(rawId) {
  return crypto
    .createHash("sha256")
    .update(`vid:${getSalt()}:${String(rawId || "")}`)
    .digest("hex")
    .slice(0, 32);
}

export function parseVisitorCookie(request) {
  let raw = request?.cookies?.get?.(VISITOR_COOKIE_NAME)?.value;
  if (!raw) {
    const header = request?.headers?.get?.("cookie") || "";
    const parts = header.split(";");
    for (const part of parts) {
      const idx = part.indexOf("=");
      if (idx === -1) continue;
      const k = part.slice(0, idx).trim();
      if (k === VISITOR_COOKIE_NAME) {
        raw = decodeURIComponent(part.slice(idx + 1).trim());
        break;
      }
    }
  }
  const clean = String(raw || "").trim().toLowerCase();
  return VISITOR_ID_RE.test(clean) ? clean : "";
}

// Resolusi pengunjung unik untuk request saat ini.
// - Jika browser sudah punya cookie valid: pakai kembali.
// - Jika belum: buat ID acak baru agar browser tersebut unik di database.
export function resolveVisitor(request) {
  const existing = parseVisitorCookie(request);
  if (existing) {
    return {
      visitorId: existing,
      visitorHash: hashVisitor(existing),
      isNew: false,
    };
  }
  const fresh = generateVisitorId();
  return {
    visitorId: fresh,
    visitorHash: hashVisitor(fresh),
    isNew: true,
  };
}

export function attachVisitorCookie(response, visitor) {
  if (!response?.cookies?.set || !visitor?.isNew || !VISITOR_ID_RE.test(visitor.visitorId)) {
    return response;
  }
  response.cookies.set(VISITOR_COOKIE_NAME, visitor.visitorId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: VISITOR_COOKIE_MAX_AGE,
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}
