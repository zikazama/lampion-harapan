import { NextResponse } from "next/server";
import { deleteWish, normalizeCode } from "@/lib/store";
import { safeEqualText } from "@/lib/crypto";
import { mongoErrorResponse } from "@/lib/mongodb";
import { consumeRateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

// Endpoint moderasi admin. Aktif hanya jika env ADMIN_SECRET di-set.
export async function DELETE(request, { params }) {
  const secret = process.env.ADMIN_SECRET || "";
  if (!secret) {
    return NextResponse.json({ error: "Endpoint admin belum diaktifkan." }, { status: 503 });
  }

  const provided = request.headers.get("x-admin-secret") || "";
  if (!safeEqualText(provided, secret)) {
    return NextResponse.json({ error: "Tidak diizinkan." }, { status: 401 });
  }

  const { code } = await params;
  const clean = normalizeCode(code);
  if (!clean) {
    return NextResponse.json({ error: "Format kode lampion tidak valid." }, { status: 400 });
  }

  try {
    const limit = await consumeRateLimit(request, "delete");
    if (!limit.allowed) {
      return NextResponse.json({ error: "Terlalu banyak permintaan." }, { status: 429 });
    }
    const ok = await deleteWish(clean);
    return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
  } catch (err) {
    const mongoErr = mongoErrorResponse(err);
    if (mongoErr) return NextResponse.json(mongoErr.body, { status: mongoErr.status });
    console.error("[DELETE /api/admin/wishes/[code]]", err);
    return NextResponse.json({ error: "Gagal menghapus lampion." }, { status: 500 });
  }
}
