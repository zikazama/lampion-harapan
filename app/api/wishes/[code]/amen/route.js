import { NextResponse } from "next/server";
import { addAmenOnce, normalizeCode } from "@/lib/store";
import { mongoErrorResponse } from "@/lib/mongodb";
import { consumeRateLimit } from "@/lib/ratelimit";
import { attachVisitorCookie, resolveVisitor } from "@/lib/visitor";

export const dynamic = "force-dynamic";

export async function POST(request, { params }) {
  const { code } = await params;
  const clean = normalizeCode(code);
  if (!clean) {
    return NextResponse.json({ error: "Format kode lampion tidak valid." }, { status: 400 });
  }

  const visitor = resolveVisitor(request);
  try {
    const limit = await consumeRateLimit(request, "amen");
    if (!limit.allowed) {
      return attachVisitorCookie(
        NextResponse.json(
          { error: "Pelan-pelan ya, coba beberapa detik lagi." },
          { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
        ),
        visitor
      );
    }
    const result = await addAmenOnce(clean, visitor.visitorHash);
    if (!result) {
      return attachVisitorCookie(
        NextResponse.json({ error: "Lampion tidak ditemukan." }, { status: 404 }),
        visitor
      );
    }
    return attachVisitorCookie(
      NextResponse.json({
        wish: result.wish,
        amenCount: result.amenCount,
        alreadyAmened: result.alreadyAmened,
      }),
      visitor
    );
  } catch (err) {
    const mongoErr = mongoErrorResponse(err);
    if (mongoErr) return attachVisitorCookie(NextResponse.json(mongoErr.body, { status: mongoErr.status }), visitor);
    console.error("[POST /api/wishes/[code]/amen]", err);
    return attachVisitorCookie(NextResponse.json({ error: "Gagal mengaminkan harapan." }, { status: 500 }), visitor);
  }
}
