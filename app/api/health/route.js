import { NextResponse } from "next/server";
import { getDb, MongoNotConfiguredError } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    return NextResponse.json({ ok: true, db: "connected" });
  } catch (err) {
    if (err instanceof MongoNotConfiguredError || err?.code === "MONGODB_NOT_CONFIGURED") {
      return NextResponse.json({ ok: false, db: "not_configured" }, { status: 503 });
    }
    return NextResponse.json({ ok: false, db: "unreachable" }, { status: 503 });
  }
}
