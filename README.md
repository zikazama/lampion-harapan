# Lampion Harapan — Next.js + Three.js (v4.1)

Aplikasi mobile-first untuk menulis harapan, memilih warna lampion dan tulisan, menerbangkannya dalam adegan 3D Three.js, menjelajah lampion orang lain, mengaminkan harapan, dan membagikan kartu maupun link undangan `/lampion/KODE`.

## Menjalankan Lokal

```bash
npm install
cp .env.example .env.local   # isi MONGODB_URI (dan env opsional lain)
npm run dev
```

Buka `http://localhost:3000`.

### Cek build dan test

```bash
npm test
npm run build
npm start
```

## Variabel Lingkungan

Lihat `.env.example`:

- `NEXT_PUBLIC_SITE_URL` — URL publik situs untuk `metadataBase`, Open Graph, `robots.txt`, dan `sitemap.xml`.
- `MONGODB_URI` — connection string MongoDB Atlas (wajib).
- `MONGODB_DB` — nama database (opsional, default `lampion_harapan`).
- `RATE_LIMIT_SALT` — salt tambahan untuk hash IP pada rate limiter dan laporan.
- `ADMIN_SECRET` — rahasia opsional untuk mengaktifkan `DELETE /api/admin/wishes/[code]` (via header `x-admin-secret`).
- `OPENAI_BASE_URL`, `OPENAI_API_KEY`, `OPENAI_MODEL` — opsional untuk balasan penyemangat AI server-side. Tanpa env ini, dipakai kalimat fallback bawaan.

## API

```text
GET    /api/health                                -> cek status koneksi MongoDB
POST   /api/wishes                                -> 201 { wish, deleteToken }
GET    /api/wishes?codes=KODE1,KODE2              -> batch untuk tab Harapanku
GET    /api/wishes?latest=30&exclude=...          -> lampion terbaru + totalAll/totalOthers
GET    /api/wishes?limit=10&offset=0&sort=latest|random&seed=...&q=...&color=#RRGGBB&exclude=...
GET    /api/wishes/KODE                           -> detail lampion publik
DELETE /api/wishes/KODE                           -> wajib header x-delete-token yang cocok
POST   /api/wishes/KODE/amen                      -> tambah hitungan "Aminkan" secara atomik
POST   /api/wishes/KODE/report                    -> laporkan lampion ke koleksi reports
DELETE /api/admin/wishes/KODE                     -> moderasi admin (header x-admin-secret)
POST   /api/encouragement                         -> wajib { code, deleteToken } milik lampion di DB
```

## Yang Diperbaiki di v4.1

1. **Keamanan dan moderasi**
   - Token kepemilikan hapus (`deleteToken`, hanya hash SHA-256 yang disimpan di MongoDB) dan verifikasi `timingSafeEqual` di `DELETE /api/wishes/[code]`.
   - `hapus()` di klien menangani error dengan jujur dan tidak menghapus daftar lokal jika server gagal.
   - `POST /api/encouragement` terikat ke `{ code, deleteToken }` milik lampion di database, memakai teks dari DB, dan menyimpan hasilnya sekali per lampion.
   - Validasi input konsisten (`.trim()`, batas panjang, validasi warna `#RRGGBB` ketat dengan default `#ffb454`/`#5b2a12`) serta moderasi dasar tautan, spam, dan kata kasar.
   - Rate limiter atomik berbasis MongoDB (`findOneAndUpdate` + TTL index) dengan hash IP untuk bucket `insert`, `ai`, `delete`, `report`, `amen`, dan `read`.
   - Tombol **Laporkan** (`POST /api/wishes/[code]/report`) dan endpoint admin opsional (`DELETE /api/admin/wishes/[code]`).
2. **Performa Three.js dan bug UI**
   - Renderer WebGL `LanternScene` kini dipasang sekali per `variant`. Ketikan draft hanya memperbarui tekstur lampion utama (debounce 70ms), dan polling 8 detik hanya menambah/menghapus lampion latar yang berubah.
   - `prefers-reduced-motion` sekarang benar-benar menonaktifkan kembang api.
   - `app/lampion/[code]/opengraph-image.js` aman terhadap error DB dan tidak bergantung pada font sistem `Georgia`.
   - Pagination `GET /api/wishes` langsung dijalankan di MongoDB untuk `sort=latest` dan dibatasi pool 200 untuk `sort=random`, plus batch `?codes=...` untuk tab Harapanku.
   - Status jumlah lampion di header memakai hitungan asli dari database (`totalOthers`).
   - Urutan Jelajah tidak melompat saat scroll; mode `Acak` menampilkan tombol **Acak ulang lampion** saat habis.
   - Modal mendukung tombol `Escape`, focus trap, dan pengembalian fokus. Baris tab Harapanku tidak lagi menaruh tombol di dalam `role="button"`.
   - Target sentuh tombol utama ditingkatkan ke minimal 44–48px.
3. **Fitur baru**
   - Tombol **Salin link** dan **Bagikan** (Web Share API, WhatsApp, Threads) pada kartu undangan dan `/lampion/[code]`.
   - Halaman `/lampion/[code]` dilengkapi tanggal, reaksi **Aminkan**, **Unduh kartu**, **Salin link**, **Bagikan**, **Laporkan**, dan pemutar musik.
   - Pencarian teks/nama/kode, filter warna, serta pilihan urutan **Terbaru** / **Acak** di tab Jelajah.
   - Cadangan (**Ekspor / Impor JSON**) daftar Harapanku agar aman saat pindah perangkat.
   - Catatan privasi singkat di form harapan dan deteksi status saat YouTube musik tidak dapat dimuat.
4. **Kesiapan produksi**
   - `next.config.mjs` dengan header keamanan (`CSP`, `Referrer-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Permissions-Policy`, `HSTS`).
   - `next/font/google` (`Marcellus` dan `Plus Jakarta Sans`), `metadataBase`, dan OG image default beranda (`app/opengraph-image.js`) + `app/apple-icon.js`.
   - Halaman `app/not-found.js`, `app/error.js`, `app/global-error.js`, `app/loading.js`.
   - `app/robots.js`, `app/sitemap.js`, `app/manifest.js`, dan `app/api/health/route.js`.
   - Unit test dasar (`npm test`).

## Catatan

- Label tombol musik saat belum berbunyi: `"Mulai musik"`, saat bermain: `"Musik On"`, saat dimatikan: `"Musik Off"`, saat YouTube gagal dimuat: `"Musik tidak tersedia"`.
- Salin `.env.example` ke `.env.local` dengan kredensial MongoDB Atlas milikmu sebelum menjalankan fitur penyimpanan.
