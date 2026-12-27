import { NextResponse } from "next/server";
import { incrementAmen, normalizeCode } from "@/lib/store";
import { mongoErrorResponse } from "@/lib/mongodb";
import { consumeRateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

export async function POST(request, { params }) {
  const { code } = await params;
  const clean = normalizeCode(code);
  if (!clean) {
    return NextResponse.json({ error: "Format kode lampion tidak valid." }, { status: 400 });
  }

  try {
    const limit = await consumeRateLimit(request, "amen");
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Pelan-pelan ya, coba beberapa detik lagi." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }
    const wish = await incrementAmen(clean);
    if (!wish) {
      return NextResponse.json({ error: "Lampion tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ wish, amenCount: wish.amenCount });
  } catch (err) {
    const mongoErr = mongoErrorResponse(err);
    if (mongoErr) return NextResponse.json(mongoErr.body, { status: mongoErr.status });
    console.error("[POST /api/wishes/[code]/amen]", err);
    return NextResponse.json({ error: "Gagal mengaminkan harapan." }, { status: 500 });
  }
}
