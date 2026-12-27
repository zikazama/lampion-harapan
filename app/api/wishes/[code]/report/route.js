import { NextResponse } from "next/server";
import { createReport, getWish, normalizeCode } from "@/lib/store";
import { hashIp } from "@/lib/crypto";
import { REPORT_REASONS } from "@/lib/moderation";
import { mongoErrorResponse } from "@/lib/mongodb";
import { clientIp, consumeRateLimit } from "@/lib/ratelimit";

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

  try {
    const limit = await consumeRateLimit(request, "report");
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak laporan dalam waktu singkat. Coba sebentar lagi." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }
    const wish = await getWish(clean);
    if (!wish) {
      return NextResponse.json({ error: "Lampion tidak ditemukan." }, { status: 404 });
    }
    const reporterHash = hashIp(clientIp(request));
    const result = await createReport({ code: clean, reason, reporterHash });
    return NextResponse.json({ ok: true, duplicate: !!result?.duplicate });
  } catch (err) {
    const mongoErr = mongoErrorResponse(err);
    if (mongoErr) return NextResponse.json(mongoErr.body, { status: mongoErr.status });
    console.error("[POST /api/wishes/[code]/report]", err);
    return NextResponse.json({ error: "Gagal mengirim laporan." }, { status: 500 });
  }
}
