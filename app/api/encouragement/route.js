import { NextResponse } from "next/server";
import { getWishForAuth, normalizeCode, saveEncouragement } from "@/lib/store";
import { hashSecret, safeEqualHex } from "@/lib/crypto";
import { consumeRateLimit } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

// Balasan penyemangat AI terikat ke lampion yang benar-benar dibuat.
// Klien wajib mengirim { code, deleteToken } dari respons POST /api/wishes.
// Teks dan nama dibaca dari database (bukan teks bebas dari klien), dan
// hasilnya disimpan sekali per lampion agar tidak menghabiskan kuota AI.

const FALLBACKS = [
  "Harapanmu sudah terbang ke langit, semoga semesta ikut mengaminkannya. Tetap semangat, langkah kecilmu hari ini berarti besar.",
  "Lampionmu menyala terang malam ini. Semoga yang kamu harapkan makin dekat, satu hari dalam satu waktu.",
  "Indah sekali harapanmu. Terus percaya dan berproses, langit sedang mendengarkan.",
];

function fallback(seedText) {
  let h = 0;
  for (const c of String(seedText || "")) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return FALLBACKS[h % FALLBACKS.length];
}

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const code = normalizeCode(body?.code);
  const deleteToken = String(body?.deleteToken || "").trim();
  const cacheOnly = Boolean(body?.cacheOnly);

  if (!code || !deleteToken) {
    return NextResponse.json(
      { error: "Kode lampion dan token kepemilikan diperlukan." },
      { status: 400 }
    );
  }

  let wish;
  try {
    wish = await getWishForAuth(code);
  } catch {
    if (cacheOnly) {
      return NextResponse.json({ message: null, fallback: false, cached: false });
    }
    return NextResponse.json({ message: fallback(code), fallback: true });
  }

  if (!wish) {
    return NextResponse.json({ error: "Lampion tidak ditemukan." }, { status: 404 });
  }
  if (!wish.deleteTokenHash || !safeEqualHex(hashSecret(deleteToken), wish.deleteTokenHash)) {
    return NextResponse.json({ error: "Tidak diizinkan meminta balasan untuk lampion ini." }, { status: 403 });
  }
  if (wish.encouragement) {
    return NextResponse.json({ message: wish.encouragement, fallback: false, cached: true });
  }
  if (cacheOnly) {
    return NextResponse.json({ message: null, fallback: false, cached: false });
  }

  try {
    const limit = await consumeRateLimit(request, "ai");
    if (!limit.allowed) {
      return NextResponse.json(
        { message: fallback(wish.text), fallback: true, retryAfterSeconds: limit.retryAfterSeconds },
        { headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }
  } catch {
    // Database rate-limit bermasalah tidak boleh menggagalkan balasan.
  }

  const baseUrl = (process.env.OPENAI_BASE_URL || "").replace(/\/$/, "");
  const apiKey = process.env.NINEROUTER_API_KEY || process.env.OPENAI_API_KEY || "";
  const model = process.env.OPENAI_MODEL || "deepseek-v4.1-flash";
  if (!baseUrl || !apiKey || apiKey.includes("YOUR_")) {
    const msg = fallback(wish.text);
    return NextResponse.json({ message: msg, fallback: true });
  }

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content:
              "Kamu adalah suara langit malam yang hangat. Balas harapan pengguna dengan ucapan positif singkat penyemangat dalam Bahasa Indonesia, menanggapi isi keinginannya secara spesifik. Maksimal 1-2 kalimat pendek, tanpa emoji berlebihan, tanpa tanda kutip pembuka/penutup.",
          },
          {
            role: "user",
            content: `${wish.name && wish.name !== "Seseorang" ? `Namaku ${wish.name}. ` : ""}Harapanku: ${wish.text}`,
          },
        ],
        temperature: 0.8,
        max_tokens: 180,
        stream: false,
      }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new Error(`AI HTTP ${res.status}`);
    const data = await res.json();
    const message = String(data?.choices?.[0]?.message?.content || "")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 280);
    if (!message) throw new Error("AI kosong");
    await saveEncouragement(code, message).catch(() => {});
    return NextResponse.json({ message, fallback: false });
  } catch {
    return NextResponse.json({ message: fallback(wish.text), fallback: true });
  }
}
