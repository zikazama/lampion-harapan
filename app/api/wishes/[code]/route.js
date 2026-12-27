import { NextResponse } from "next/server";
import { deleteWish, getWish, getWishForAuth, normalizeCode } from "@/lib/store";
import { hashSecret, safeEqualHex } from "@/lib/crypto";
import { mongoErrorResponse } from "@/lib/mongodb";
import { consumeRateLimit } from "@/lib/ratelimit";
import { canDeleteWish, DELETE_WINDOW_MINUTES } from "@/lib/site";

export const dynamic = "force-dynamic";

function extractToken(request, body) {
  const headerToken = request.headers.get("x-delete-token");
  if (headerToken) return headerToken.trim();
  const auth = request.headers.get("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  if (typeof body?.token === "string") return body.token.trim();
  return "";
}

export async function GET(request, { params }) {
  const { code } = await params;
  const clean = normalizeCode(code);
  if (!clean) {
    return NextResponse.json({ error: "Format kode lampion tidak valid." }, { status: 400 });
  }
  try {
    const readLimit = await consumeRateLimit(request, "read");
    if (!readLimit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan. Coba sebentar lagi ya." },
        { status: 429, headers: { "Retry-After": String(readLimit.retryAfterSeconds) } }
      );
    }
    const wish = await getWish(clean);
    if (!wish) return NextResponse.json({ error: "Lampion tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ wish });
  } catch (err) {
    const mongoErr = mongoErrorResponse(err);
    if (mongoErr) return NextResponse.json(mongoErr.body, { status: mongoErr.status });
    console.error("[GET /api/wishes/[code]]", err);
    return NextResponse.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { code } = await params;
  const clean = normalizeCode(code);
  if (!clean) {
    return NextResponse.json({ error: "Format kode lampion tidak valid." }, { status: 400 });
  }

  const body = await request.json().catch(() => ({}));
  const token = extractToken(request, body);
  if (!token) {
    return NextResponse.json(
      { error: "Token kepemilikan diperlukan untuk menghapus lampion ini." },
      { status: 401 }
    );
  }

  try {
    const limit = await consumeRateLimit(request, "delete");
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Terlalu banyak percobaan hapus. Tunggu ${limit.retryAfterSeconds} detik lagi ya.` },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }
    const existing = await getWishForAuth(clean);
    if (!existing) {
      return NextResponse.json({ error: "Lampion tidak ditemukan." }, { status: 404 });
    }
    if (!existing.deleteTokenHash || !safeEqualHex(hashSecret(token), existing.deleteTokenHash)) {
      return NextResponse.json(
        { error: "Kamu tidak punya izin untuk menghapus lampion ini." },
        { status: 403 }
      );
    }
    if (!canDeleteWish(existing.createdAt)) {
      return NextResponse.json(
        {
          error: `Lampion yang sudah lebih dari ${DELETE_WINDOW_MINUTES} menit tidak bisa dihapus.`,
          code: "DELETE_WINDOW_EXPIRED",
        },
        { status: 403 }
      );
    }
    const ok = await deleteWish(clean);
    return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
  } catch (err) {
    const mongoErr = mongoErrorResponse(err);
    if (mongoErr) return NextResponse.json(mongoErr.body, { status: mongoErr.status });
    console.error("[DELETE /api/wishes/[code]]", err);
    return NextResponse.json({ error: "Gagal menghapus lampion." }, { status: 500 });
  }
}
