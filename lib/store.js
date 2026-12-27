import {
  getAmensCollection,
  getReportsCollection,
  getVisitorsCollection,
  getWishesCollection,
} from "./mongodb.js";
import { generateDeleteToken, hashSecret } from "./crypto.js";
import { checkModeration, escapeRegex } from "./moderation.js";

// Penyimpanan wishes di MongoDB Atlas, koleksi "wishes".
// Dokumen internal:
//   { code, name, text, lanternColor, textColor, createdAt, amenCount,
//     deleteTokenHash, encouragement, visitorHash }
// Field sensitif (_id, deleteTokenHash, encouragement, visitorHash) tidak pernah dikirim
// pada projection publik.

export const DEFAULT_LANTERN_COLOR = "#ffb454";
export const DEFAULT_TEXT_COLOR = "#5b2a12";
export const MAX_TEXT_LENGTH = 120;
export const MAX_NAME_LENGTH = 30;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const CODE_RE = /^[A-Z0-9]{6}$/;
const RANDOM_POOL_LIMIT = 200;

const PUBLIC_PROJECTION = { _id: 0, deleteTokenHash: 0, encouragement: 0, visitorHash: 0 };

function normalizeWish(doc) {
  if (!doc) return null;
  return {
    code: doc.code,
    name: doc.name,
    text: doc.text,
    lanternColor: doc.lanternColor,
    textColor: doc.textColor,
    createdAt: doc.createdAt,
    amenCount: Number.isFinite(doc.amenCount) ? doc.amenCount : 0,
  };
}

function makeCode() {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

export function normalizeCode(raw) {
  const c = String(raw || "").trim().toUpperCase();
  return CODE_RE.test(c) ? c : "";
}

export function shuffledWithSeed(items, seed) {
  let h = 2166136261;
  const s = String(seed);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  const rand = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function validateWishInput(body) {
  const text = String(body?.text ?? "").trim();
  const rawName = String(body?.name ?? "").trim();
  const name = rawName || "Seseorang";
  const lanternColor =
    body?.lanternColor === undefined || body?.lanternColor === ""
      ? DEFAULT_LANTERN_COLOR
      : String(body.lanternColor).trim().toLowerCase();
  const textColor =
    body?.textColor === undefined || body?.textColor === ""
      ? DEFAULT_TEXT_COLOR
      : String(body.textColor).trim().toLowerCase();

  if (!text) return { ok: false, error: "Harapan tidak boleh kosong." };
  if (text.length > MAX_TEXT_LENGTH) {
    return { ok: false, error: `Harapan maksimal ${MAX_TEXT_LENGTH} karakter.` };
  }
  if (name.length > MAX_NAME_LENGTH) {
    return { ok: false, error: `Nama/username maksimal ${MAX_NAME_LENGTH} karakter.` };
  }
  if (!HEX_COLOR_RE.test(lanternColor)) {
    return { ok: false, error: "Warna lampion tidak valid (gunakan format #RRGGBB)." };
  }
  if (!HEX_COLOR_RE.test(textColor)) {
    return { ok: false, error: "Warna tulisan tidak valid (gunakan format #RRGGBB)." };
  }

  const modText = checkModeration(text);
  if (!modText.ok) return modText;
  if (rawName) {
    const modName = checkModeration(rawName);
    if (!modName.ok) return modName;
  }

  return { ok: true, value: { name, text, lanternColor, textColor } };
}

function buildFilter({ excludeCodes = [], q = "", color = "" } = {}) {
  const filter = {};
  if (excludeCodes.length) {
    filter.code = { $nin: excludeCodes };
  }
  const cleanColor = String(color || "").trim().toLowerCase();
  if (HEX_COLOR_RE.test(cleanColor)) {
    filter.lanternColor = cleanColor;
  }
  const cleanQ = String(q || "").trim().slice(0, 60);
  if (cleanQ) {
    const rx = new RegExp(escapeRegex(cleanQ), "i");
    filter.$or = [{ text: rx }, { name: rx }, { code: cleanQ.toUpperCase() }];
  }
  return filter;
}

export async function listLatestWishes(limit = 30, excludeCodes = []) {
  const wishes = await getWishesCollection();
  const filter = buildFilter({ excludeCodes });
  const docs = await wishes
    .find(filter, { projection: PUBLIC_PROJECTION })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();
  return docs.map(normalizeWish);
}

// Query berskala besar:
// - sort="latest": pagination langsung di MongoDB (.sort + .skip + .limit)
// - sort="random": ambil pool maksimal 200 terbaru sesuai filter lalu acak per seed
export async function queryWishes({
  sort = "latest",
  limit = 10,
  offset = 0,
  seed = "default",
  excludeCodes = [],
  q = "",
  color = "",
} = {}) {
  const wishes = await getWishesCollection();
  const filter = buildFilter({ excludeCodes, q, color });
  const [totalMatches, totalAll] = await Promise.all([
    wishes.countDocuments(filter),
    wishes.countDocuments({}),
  ]);

  if (sort === "random") {
    const poolDocs = await wishes
      .find(filter, { projection: PUBLIC_PROJECTION })
      .sort({ createdAt: -1 })
      .limit(RANDOM_POOL_LIMIT)
      .toArray();
    const ordered = shuffledWithSeed(poolDocs.map(normalizeWish), seed);
    const page = ordered.slice(offset, offset + limit);
    const nextOffset = offset + page.length;
    return {
      wishes: page,
      totalOthers: ordered.length,
      totalAll,
      offset,
      limit,
      hasMore: nextOffset < ordered.length,
      nextOffset,
      seed,
      sort: "random",
    };
  }

  const docs = await wishes
    .find(filter, { projection: PUBLIC_PROJECTION })
    .sort({ createdAt: -1 })
    .skip(offset)
    .limit(limit)
    .toArray();
  const page = docs.map(normalizeWish);
  const nextOffset = offset + page.length;
  return {
    wishes: page,
    totalOthers: totalMatches,
    totalAll,
    offset,
    limit,
    hasMore: nextOffset < totalMatches,
    nextOffset,
    seed,
    sort: "latest",
  };
}

export async function getWishesByCodes(codes) {
  const clean = [...new Set((codes || []).map(normalizeCode).filter(Boolean))].slice(0, 50);
  if (!clean.length) return [];
  const wishes = await getWishesCollection();
  const docs = await wishes
    .find({ code: { $in: clean } }, { projection: PUBLIC_PROJECTION })
    .toArray();
  const byCode = new Map(docs.map((d) => [d.code, normalizeWish(d)]));
  return clean.map((c) => byCode.get(c)).filter(Boolean);
}

export async function countWishes(filter = {}) {
  const wishes = await getWishesCollection();
  return wishes.countDocuments(filter);
}

export async function getWish(code) {
  const clean = normalizeCode(code);
  if (!clean) return null;
  const wishes = await getWishesCollection();
  const doc = await wishes.findOne({ code: clean }, { projection: PUBLIC_PROJECTION });
  return normalizeWish(doc);
}

export async function getWishForAuth(code) {
  const clean = normalizeCode(code);
  if (!clean) return null;
  const wishes = await getWishesCollection();
  return wishes.findOne({ code: clean }, { projection: { _id: 0 } });
}

export async function touchVisitor(visitorHash) {
  if (!visitorHash) return;
  const visitors = await getVisitorsCollection();
  const now = new Date().toISOString();
  await visitors.updateOne(
    { visitorHash },
    {
      $setOnInsert: { visitorHash, firstSeenAt: now, wishCount: 0, amenCount: 0 },
      $set: { lastSeenAt: now },
    },
    { upsert: true }
  );
}

export async function createWish({ name, text, lanternColor, textColor, visitorHash = "" }) {
  const checked = validateWishInput({ name, text, lanternColor, textColor });
  if (!checked.ok) {
    const err = new Error(checked.error);
    err.status = 400;
    throw err;
  }

  const wishes = await getWishesCollection();
  const deleteToken = generateDeleteToken();
  const deleteTokenHash = hashSecret(deleteToken);
  const now = new Date().toISOString();
  const base = {
    ...checked.value,
    amenCount: 0,
    deleteTokenHash,
    ...(visitorHash ? { visitorHash } : {}),
    createdAt: now,
  };

  for (let attempt = 0; attempt < 5; attempt++) {
    const doc = { code: makeCode(), ...base };
    try {
      await wishes.insertOne({ ...doc });
      if (visitorHash) {
        const visitors = await getVisitorsCollection();
        await visitors
          .updateOne(
            { visitorHash },
            {
              $setOnInsert: { visitorHash, firstSeenAt: now, amenCount: 0 },
              $set: { lastSeenAt: now },
              $inc: { wishCount: 1 },
            },
            { upsert: true }
          )
          .catch(() => {});
      }
      return { wish: normalizeWish(doc), deleteToken };
    } catch (err) {
      if (err?.code !== 11000 || attempt === 4) throw err;
    }
  }
  throw new Error("Gagal membuat kode lampion unik, coba lagi.");
}

export async function deleteWish(code) {
  const clean = normalizeCode(code);
  if (!clean) return false;
  const wishes = await getWishesCollection();
  const result = await wishes.deleteOne({ code: clean });
  return result.deletedCount > 0;
}

// Atomik: 1 pengunjung unik (visitorHash) hanya bisa mengaminkan 1 lampion sekali.
// Dijaga oleh unique compound index { code: 1, visitorHash: 1 } di koleksi "amens".
export async function addAmenOnce(code, visitorHash) {
  const clean = normalizeCode(code);
  if (!clean) return null;
  const wishes = await getWishesCollection();
  const existingWish = await wishes.findOne({ code: clean }, { projection: PUBLIC_PROJECTION });
  if (!existingWish) return null;

  const amens = await getAmensCollection();
  const now = new Date().toISOString();
  try {
    await amens.insertOne({ code: clean, visitorHash, createdAt: now });
  } catch (err) {
    if (err?.code === 11000) {
      const normalized = normalizeWish(existingWish);
      return { wish: normalized, amenCount: normalized.amenCount, alreadyAmened: true };
    }
    throw err;
  }

  const updated = await wishes.findOneAndUpdate(
    { code: clean },
    { $inc: { amenCount: 1 } },
    { returnDocument: "after", projection: PUBLIC_PROJECTION }
  );

  if (visitorHash) {
    const visitors = await getVisitorsCollection();
    await visitors
      .updateOne(
        { visitorHash },
        {
          $setOnInsert: { visitorHash, firstSeenAt: now, wishCount: 0 },
          $set: { lastSeenAt: now },
          $inc: { amenCount: 1 },
        },
        { upsert: true }
      )
      .catch(() => {});
  }

  const normalized = normalizeWish(updated || existingWish);
  return { wish: normalized, amenCount: normalized.amenCount, alreadyAmened: false };
}

export async function saveEncouragement(code, message) {
  const clean = normalizeCode(code);
  if (!clean) return;
  const wishes = await getWishesCollection();
  await wishes.updateOne({ code: clean }, { $set: { encouragement: String(message || "").slice(0, 280) } });
}

export async function createReport({ code, reason, reporterHash }) {
  const clean = normalizeCode(code);
  if (!clean) return null;
  const reports = await getReportsCollection();
  const existing = await reports.findOne({ code: clean, reporterHash });
  if (existing) return { duplicate: true };
  await reports.insertOne({
    code: clean,
    reason: String(reason || "lainnya").slice(0, 40),
    reporterHash,
    createdAt: new Date().toISOString(),
  });
  return { duplicate: false };
}
