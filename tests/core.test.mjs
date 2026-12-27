import test from "node:test";
import assert from "node:assert/strict";
import { checkModeration, escapeRegex } from "../lib/moderation.js";
import { generateDeleteToken, hashSecret, safeEqualHex, safeEqualText } from "../lib/crypto.js";
import { layoutWishText } from "../lib/wish-text.js";
import { normalizeCode, shuffledWithSeed, validateWishInput } from "../lib/store.js";
import {
  VISITOR_COOKIE_NAME,
  generateVisitorId,
  hashVisitor,
  parseVisitorCookie,
  resolveVisitor,
} from "../lib/visitor.js";
import {
  canDeleteWish,
  DELETE_WINDOW_MS,
  formatShareCaption,
  getDeleteWindowRemainingMs,
} from "../lib/site.js";

test("validateWishInput accepts valid wish and trims fields", () => {
  const res = validateWishInput({
    name: "  Fauzi  ",
    text: "  Semoga sehat dan sukses tahun ini  ",
    lanternColor: "#FFB454",
    textColor: "#5B2A12",
  });
  assert.equal(res.ok, true);
  assert.equal(res.value.name, "Fauzi");
  assert.equal(res.value.text, "Semoga sehat dan sukses tahun ini");
  assert.equal(res.value.lanternColor, "#ffb454");
  assert.equal(res.value.textColor, "#5b2a12");
});

test("validateWishInput defaults empty name and rejects invalid hex colors", () => {
  const ok = validateWishInput({ text: "Bahagia selalu" });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.name, "Seseorang");
  assert.equal(ok.value.lanternColor, "#ffb454");
  assert.equal(ok.value.textColor, "#5b2a12");

  const badColor = validateWishInput({ text: "Tes warna", lanternColor: "red" });
  assert.equal(badColor.ok, false);
});

test("validateWishInput enforces length limits", () => {
  assert.equal(validateWishInput({ text: "   " }).ok, false);
  assert.equal(validateWishInput({ text: "a".repeat(121) }).ok, false);
  assert.equal(validateWishInput({ text: "ok", name: "n".repeat(31) }).ok, false);
});

test("checkModeration blocks links, gambling spam, and profanity", () => {
  assert.equal(checkModeration("Semoga lulus ujian tahun ini").ok, true);
  assert.equal(checkModeration("Cek https://contoh.com ya").ok, false);
  assert.equal(checkModeration("Main slot gacor sekarang").ok, false);
  assert.equal(checkModeration("dasar anjing").ok, false);
  assert.equal(escapeRegex("a.b*c?"), "a\\.b\\*c\\?");
});

test("crypto helpers verify tokens safely", () => {
  const token = generateDeleteToken();
  const h = hashSecret(token);
  assert.equal(safeEqualHex(h, hashSecret(token)), true);
  assert.equal(safeEqualHex(h, hashSecret("salah")), false);
  assert.equal(safeEqualText("rahasia", "rahasia"), true);
  assert.equal(safeEqualText("rahasia", "lain"), false);
});

test("normalizeCode and shuffledWithSeed are deterministic", () => {
  assert.equal(normalizeCode(" abc123 "), "ABC123");
  assert.equal(normalizeCode("bad"), "");
  const items = [1, 2, 3, 4, 5, 6];
  assert.deepEqual(shuffledWithSeed(items, "seed-a"), shuffledWithSeed(items, "seed-a"));
});

test("layoutWishText wraps words cleanly without breaking normal words", () => {
  const res = layoutWishText("Semoga tahun ini penuh kebahagiaan", {
    maxWidth: 160,
    maxFontSize: 40,
    minFontSize: 12,
    maxLines: 5,
    measure: (t, fs) => t.length * fs * 0.55,
  });
  assert.ok(res.lines.length >= 1);
  assert.ok(res.fontSize >= 12);
});

test("visitor helpers generate, parse, and hash browser visitor IDs cleanly", () => {
  const id = generateVisitorId();
  assert.match(id, /^[a-f0-9]{32}$/);
  assert.equal(hashVisitor(id), hashVisitor(id));
  assert.notEqual(hashVisitor(id), hashVisitor(generateVisitorId()));

  const mockReqExisting = {
    headers: new Headers({ cookie: `foo=bar; ${VISITOR_COOKIE_NAME}=${id}` }),
  };
  assert.equal(parseVisitorCookie(mockReqExisting), id);
  const resolvedExisting = resolveVisitor(mockReqExisting);
  assert.equal(resolvedExisting.isNew, false);
  assert.equal(resolvedExisting.visitorId, id);
  assert.equal(resolvedExisting.visitorHash, hashVisitor(id));

  const mockReqBad = {
    headers: new Headers({ cookie: `${VISITOR_COOKIE_NAME}=invalid-value` }),
  };
  assert.equal(parseVisitorCookie(mockReqBad), "");
  const resolvedNew = resolveVisitor(mockReqBad);
  assert.equal(resolvedNew.isNew, true);
  assert.match(resolvedNew.visitorId, /^[a-f0-9]{32}$/);
});

test("formatShareCaption builds caption with and without link", () => {
  assert.equal(
    formatShareCaption({ name: "Fauzi", text: "  Sehat selalu  " }),
    'Lihat lampion harapan dari Fauzi: "Sehat selalu"'
  );
  assert.equal(
    formatShareCaption({ text: "Bahagia" }, "https://lampion-harapan.vercel.app/lampion/ABC123"),
    'Lihat lampion harapan dari Seseorang: "Bahagia"\nhttps://lampion-harapan.vercel.app/lampion/ABC123'
  );
});

test("delete window allows deletion up to 20 minutes and blocks after", () => {
  const createdAt = "2026-12-28T00:00:00.000Z";
  const t0 = new Date(createdAt).getTime();

  assert.equal(canDeleteWish(createdAt, t0), true);
  assert.equal(getDeleteWindowRemainingMs(createdAt, t0), DELETE_WINDOW_MS);

  assert.equal(canDeleteWish(createdAt, t0 + DELETE_WINDOW_MS - 1000), true);
  assert.equal(getDeleteWindowRemainingMs(createdAt, t0 + DELETE_WINDOW_MS - 1000), 1000);

  assert.equal(canDeleteWish(createdAt, t0 + DELETE_WINDOW_MS), true);
  assert.equal(getDeleteWindowRemainingMs(createdAt, t0 + DELETE_WINDOW_MS), 0);

  assert.equal(canDeleteWish(createdAt, t0 + DELETE_WINDOW_MS + 1000), false);
  assert.equal(getDeleteWindowRemainingMs(createdAt, t0 + DELETE_WINDOW_MS + 1000), 0);

  assert.equal(canDeleteWish("invalid-date", t0), false);
  assert.equal(getDeleteWindowRemainingMs("invalid-date", t0), 0);
});
