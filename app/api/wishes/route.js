import { NextResponse } from "next/server";
import {
  countWishes,
  createWish,
  getWishesByCodes,
  listLatestWishes,
  normalizeCode,
  queryWishes,
  touchVisitor,
  validateWishInput,
} from "@/lib/store";
import { mongoErrorResponse } from "@/lib/mongodb";
import { consumeRateLimit } from "@/lib/ratelimit";
import { attachVisitorCookie, resolveVisitor } from "@/lib/visitor";

export const dynamic = "force-dynamic";

function parseIntClamped(value, fallback, min, max) {
  const n = Number.parseInt(value, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function parseCodeList(raw) {
  return [...new Set(String(raw || "").split(",").map(normalizeCode).filter(Boolean))].slice(0, 50);
}

// GET /api/wishes?codes=ABC123,DEF456       -> batch wish untuk tab Harapanku
// GET /api/wishes?latest=30&exclude=...     -> lampion terbaru untuk langit + totalAll
// GET /api/wishes?limit=10&offset=0&sort=latest|random&seed=...&q=...&color=#...&exclude=...
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const visitor = resolveVisitor(request);
  try {
    const readLimit = await consumeRateLimit(request, "read");
    if (!readLimit.allowed) {
      return attachVisitorCookie(
        NextResponse.json(
          { error: "Terlalu banyak permintaan. Coba sebentar lagi ya." },
          { status: 429, headers: { "Retry-After": String(readLimit.retryAfterSeconds) } }
        ),
        visitor
      );
    }

    touchVisitor(visitor.visitorHash).catch(() => {});

    if (searchParams.has("codes")) {
      const codes = parseCodeList(searchParams.get("codes"));
      const wishes = await getWishesByCodes(codes);
      return attachVisitorCookie(NextResponse.json({ wishes }), visitor);
    }

    const exclude = parseCodeList(searchParams.get("exclude"));

    if (searchParams.has("latest")) {
      const latestLimit = parseIntClamped(searchParams.get("latest"), 30, 1, 30);
      const [wishes, totalAll, totalOthers] = await Promise.all([
        listLatestWishes(latestLimit, exclude),
        countWishes(),
        exclude.length ? countWishes({ code: { $nin: exclude } }) : countWishes(),
      ]);
      return attachVisitorCookie(NextResponse.json({ wishes, totalAll, totalOthers }), visitor);
    }

    const limit = parseIntClamped(searchParams.get("limit") ?? searchParams.get("random"), 10, 1, 50);
    const offset = parseIntClamped(searchParams.get("offset"), 0, 0, 100000);
    const seed = searchParams.get("seed") || Math.random().toString(36).slice(2, 10);
    const sort = searchParams.get("sort") === "random" ? "random" : "latest";
    const q = searchParams.get("q") || "";
    const color = searchParams.get("color") || "";

    const result = await queryWishes({ sort, limit, offset, seed, excludeCodes: exclude, q, color });
    return attachVisitorCookie(NextResponse.json(result), visitor);
  } catch (err) {
    const mongoErr = mongoErrorResponse(err);
    if (mongoErr) return attachVisitorCookie(NextResponse.json(mongoErr.body, { status: mongoErr.status }), visitor);
    console.error("[GET /api/wishes]", err);
    return attachVisitorCookie(NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 }), visitor);
  }
}

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const checked = validateWishInput(body);
  if (!checked.ok) {
    return NextResponse.json({ error: checked.error }, { status: 400 });
  }

  const visitor = resolveVisitor(request);
  try {
    const limit = await consumeRateLimit(request, "insert");
    if (!limit.allowed) {
      return attachVisitorCookie(
        NextResponse.json(
          {
            error: `Terlalu banyak lampion dalam semenit. Tunggu ${limit.retryAfterSeconds} detik lagi ya.`,
            retryAfterSeconds: limit.retryAfterSeconds,
          },
          { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
        ),
        visitor
      );
    }
    const { wish, deleteToken } = await createWish({ ...checked.value, visitorHash: visitor.visitorHash });
    return attachVisitorCookie(NextResponse.json({ wish, deleteToken }, { status: 201 }), visitor);
  } catch (err) {
    if (err?.status === 400) {
      return attachVisitorCookie(NextResponse.json({ error: err.message }, { status: 400 }), visitor);
    }
    const mongoErr = mongoErrorResponse(err);
    if (mongoErr) return attachVisitorCookie(NextResponse.json(mongoErr.body, { status: mongoErr.status }), visitor);
    console.error("[POST /api/wishes]", err);
    return attachVisitorCookie(NextResponse.json({ error: "Gagal menerbangkan lampion." }, { status: 500 }), visitor);
  }
}
