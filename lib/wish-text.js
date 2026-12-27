// Layout tulisan harapan di permukaan lampion.
//
// Aturan pemenggalan: kata normal TIDAK pernah dipecah di tengah. Ukuran font
// dikecilkan bertahap (fleksibel, agak kecil tidak apa-apa) sampai seluruh
// kata utuh muat dalam lebar aman dan jumlah baris maksimum. Hanya kata yang
// pada ukuran font minimum pun masih lebih lebar dari lebar maksimum yang
// boleh dipecah per potongan, supaya tulisan tidak keluar dari lampion.
//
// measure(text, fontSize) -> lebar teks dalam px pada ukuran font tersebut.
export function layoutWishText(text, { maxWidth, maxFontSize, minFontSize, maxLines = 7, measure }) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  if (!words.length) return { fontSize: maxFontSize, lines: [] };

  const wrap = (tokens, fontSize) => {
    const lines = [];
    let line = "";
    for (const token of tokens) {
      const test = line ? `${line} ${token}` : token;
      if (line && measure(test, fontSize) > maxWidth) {
        lines.push(line);
        line = token;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  };
  const fits = (lines, fontSize) =>
    lines.length <= maxLines && lines.every((l) => measure(l, fontSize) <= maxWidth);

  // Kecilkan font bertahap; kata selalu utuh selama fase ini.
  let fontSize = maxFontSize;
  while (true) {
    const lines = wrap(words, fontSize);
    if (fits(lines, fontSize)) return { fontSize, lines };
    if (fontSize <= minFontSize) break;
    fontSize = Math.max(minFontSize, fontSize * 0.94);
  }

  // Sudah ukuran minimum: pecah hanya kata yang sendirian masih terlalu lebar.
  const tokens = [];
  for (const word of words) {
    if (measure(word, minFontSize) <= maxWidth) {
      tokens.push(word);
      continue;
    }
    let chunk = "";
    for (const ch of word) {
      if (chunk && measure(chunk + ch, minFontSize) > maxWidth) {
        tokens.push(chunk);
        chunk = ch;
      } else {
        chunk += ch;
      }
    }
    if (chunk) tokens.push(chunk);
  }
  // Semua baris dikembalikan utuh (tidak dipotong slice) agar tidak ada
  // tulisan yang hilang; dengan batas 120 karakter dan font minimum kecil,
  // hasilnya muat dalam maxLines untuk teks normal.
  return { fontSize: minFontSize, lines: wrap(tokens, minFontSize) };
}
