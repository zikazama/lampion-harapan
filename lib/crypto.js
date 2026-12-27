import crypto from "crypto";

export function generateDeleteToken() {
  return crypto.randomBytes(24).toString("base64url");
}

export function hashSecret(value) {
  return crypto.createHash("sha256").update(String(value || "")).digest("hex");
}

export function safeEqualHex(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  if (a.length !== b.length || a.length === 0) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}

export function safeEqualText(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function hashIp(ip) {
  const salt = process.env.RATE_LIMIT_SALT || process.env.MONGODB_DB || "lampion-harapan";
  return crypto.createHash("sha256").update(`${salt}:${String(ip || "unknown")}`).digest("hex").slice(0, 32);
}
