import { NextResponse } from "next/server";
import { createReport, getWish, normalizeCode } from "@/lib/store";
import { REPORT_REASONS } from "@/lib/moderation";
import { mongoErrorResponse } from "@/lib/mongodb";
import { consumeRateLimit } from "@/lib/ratelimit";
import { attachVisitorCookie, resolveVisitor } from "@/lib/visitor";

export const dynamic = "force-dynamic";

const ALLOWED_REASONS = new Set(REPORT_REASONS.map((r) => r.id));

export async function POST(request, { params }) {
  const { code } = await params;
  const clean = normalizeCode(code);
  if (!clean) {
    return NextResponse.json({ error: "Format kode lampion tidak valid." }, { status: 400 });
  }

  const body = await request.json().catch(() => ({}));
  const reason = ALLOWED_REASONS.has(body?.reason) ? body.reason : "lainnya";
  const visitor = resolveVisitor(request);

  try {
    const limit = await consumeRateLimit(request, "report");
    if (!limit.allowed) {
      return attachVisitorCookie(
        NextResponse.json(
          { error: "Terlalu banyak laporan dalam waktu singkat. Coba sebentar lagi." },
          { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
        ),
        visitor
      );
    }
    const wish = await getWish(clean);
    if (!wish) {
      return attachVisitorCookie(
        NextResponse.json({ error: "Lampion tidak ditemukan." }, { status: 404 }),
        visitor
      );
    }
    const result = await createReport({ code: clean, reason, reporterHash: visitor.visitorHash });
    return attachVisitorCookie(
      NextResponse.json({ ok: true, duplicate: !!result?.duplicate }),
      visitor
    );
  } catch (err) {
    const mongoErr = mongoErrorResponse(err);
    if (mongoErr) return attachVisitorCookie(NextResponse.json(mongoErr.body, { status: mongoErr.status }), visitor);
    console.error("[POST /api/wishes/[code]/report]", err);
    return attachVisitorCookie(NextResponse.json({ error: "Gagal mengirim laporan." }, { status: 500 }), visitor);
  }
}
