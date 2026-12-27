// Penyimpanan lokal daftar lampion milik perangkat ini.
// Format baru: [{ code: "ABC123", token: "..." }]
// Format lama (string[]): ["ABC123"] tetap dibaca agar data lama tidak hilang.

export const MINE_KEY = "lampion-harapan:mine";
export const AMENED_KEY = "lampion-harapan:amened";

export function loadMineEntries() {
  try {
    const raw = JSON.parse(localStorage.getItem(MINE_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const out = [];
    for (const item of raw) {
      if (typeof item === "string") {
        const code = item.trim().toUpperCase();
        if (code && !seen.has(code)) {
          seen.add(code);
          out.push({ code, token: "" });
        }
      } else if (item && typeof item === "object" && typeof item.code === "string") {
        const code = item.code.trim().toUpperCase();
        if (code && !seen.has(code)) {
          seen.add(code);
          out.push({ code, token: typeof item.token === "string" ? item.token : "" });
        }
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function saveMineEntries(entries) {
  try {
    localStorage.setItem(MINE_KEY, JSON.stringify(entries));
  } catch {}
}

export function loadMineCodes() {
  return loadMineEntries().map((e) => e.code);
}

export function getMineToken(code) {
  const target = String(code || "").trim().toUpperCase();
  return loadMineEntries().find((e) => e.code === target)?.token || "";
}

export function addMineEntry(code, token = "") {
  const cleanCode = String(code || "").trim().toUpperCase();
  if (!cleanCode) return;
  const entries = loadMineEntries().filter((e) => e.code !== cleanCode);
  entries.push({ code: cleanCode, token: String(token || "") });
  saveMineEntries(entries);
}

export function removeMineEntry(code) {
  const cleanCode = String(code || "").trim().toUpperCase();
  saveMineEntries(loadMineEntries().filter((e) => e.code !== cleanCode));
}

export function exportMineBackup() {
  return JSON.stringify(
    { version: 1, exportedAt: new Date().toISOString(), wishes: loadMineEntries() },
    null,
    2
  );
}

export function importMineBackup(rawText) {
  let parsed;
  try {
    parsed = JSON.parse(String(rawText || "").trim());
  } catch {
    return { ok: false, error: "Format cadangan tidak valid. Pastikan kamu menempel JSON hasil ekspor." };
  }
  const incoming = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.wishes) ? parsed.wishes : null;
  if (!incoming) {
    return { ok: false, error: "Data cadangan tidak berisi daftar lampion." };
  }
  const map = new Map(loadMineEntries().map((e) => [e.code, e]));
  let added = 0;
  for (const item of incoming) {
    const code = String(typeof item === "string" ? item : item?.code || "").trim().toUpperCase();
    const token = typeof item === "object" && typeof item?.token === "string" ? item.token : "";
    if (!/^[A-Z0-9]{6}$/.test(code)) continue;
    if (!map.has(code)) {
      map.set(code, { code, token });
      added += 1;
    } else if (!map.get(code).token && token) {
      map.set(code, { code, token });
    }
  }
  const merged = [...map.values()];
  saveMineEntries(merged);
  return { ok: true, added, total: merged.length };
}

export function loadAmenedCodes() {
  try {
    const raw = JSON.parse(localStorage.getItem(AMENED_KEY) || "[]");
    return new Set(Array.isArray(raw) ? raw.map((c) => String(c).toUpperCase()) : []);
  } catch {
    return new Set();
  }
}

export function markAmened(code) {
  const set = loadAmenedCodes();
  set.add(String(code || "").toUpperCase());
  try {
    localStorage.setItem(AMENED_KEY, JSON.stringify([...set].slice(-200)));
  } catch {}
}
