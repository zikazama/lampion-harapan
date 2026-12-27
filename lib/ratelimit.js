import { getDb } from "./mongodb.js";
import { hashIp } from "./crypto.js";

// Rate limiter atomik di MongoDB Atlas (koleksi "rate_limits").
// Memakai fixed-window counter per (bucket, hashedIp, windowId) dengan
// findOneAndUpdate ($inc + upsert) sehingga aman terhadap burst bersamaan
// lintas instance serverless. Dokumen lama dihapus otomatis oleh TTL index.

export const RATE_LIMIT_MAX = 3;
export const RATE_LIMIT_WINDOW_SECONDS = 60;

export const RATE_LIMITS = {
  insert: { max: 3, windowSeconds: 60 },
  ai: { max: 3, windowSeconds: 60 },
  delete: { max: 10, windowSeconds: 60 },
  report: { max: 5, windowSeconds: 60 },
  amen: { max: 20, windowSeconds: 60 },
  read: { max: 120, windowSeconds: 60 },
};

let cached = globalThis.__lampionRateLimit;
if (!cached) {
  cached = globalThis.__lampionRateLimit = { indexesPromise: null };
}

async function getRateLimitsCollection() {
  const db = await getDb();
  const col = db.collection("rate_limits");
  if (!cached.indexesPromise) {
    cached.indexesPromise = (async () => {
      await col.createIndex({ key: 1 }, { unique: true });
      await col.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    })();
    cached.indexesPromise.catch(() => {
      cached.indexesPromise = null;
    });
  }
  await cached.indexesPromise;
  return col;
}

export function clientIp(request) {
  // Pada platform seperti Vercel, x-forwarded-for di-set oleh edge proxy.
  // Jika berjalan di belakang proxy sendiri, pastikan header ini ditimpa proxy.
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  // Hindari semua request tanpa IP masuk ke satu bucket ketat bersama.
  const ua = request.headers.get("user-agent") || "no-ua";
  return `local:${ua.slice(0, 64)}`;
}

// Atomik: increment + check dalam satu operasi findOneAndUpdate.
// Mengembalikan { allowed: boolean, remaining: number, retryAfterSeconds: number }.
export async function consumeRateLimit(request, bucket = "insert") {
  const cfg = RATE_LIMITS[bucket] || RATE_LIMITS.insert;
  const col = await getRateLimitsCollection();
  const ipHash = hashIp(clientIp(request));
  const now = Date.now();
  const windowMs = cfg.windowSeconds * 1000;
  const windowId = Math.floor(now / windowMs);
  const windowEnd = (windowId + 1) * windowMs;
  const expiresAt = new Date(windowEnd + 5000);
  const key = `${bucket}:${ipHash}:${windowId}`;

  const doc = await col.findOneAndUpdate(
    { key },
    {
      $inc: { count: 1 },
      $setOnInsert: { key, bucket, expiresAt },
    },
    { upsert: true, returnDocument: "after" }
  );

  const count = doc?.count ?? 1;
  const retryAfterSeconds = Math.max(1, Math.ceil((windowEnd - now) / 1000));
  if (count > cfg.max) {
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }
  return { allowed: true, remaining: Math.max(0, cfg.max - count), retryAfterSeconds };
}
