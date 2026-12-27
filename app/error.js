"use client";

import Link from "next/link";

export default function ErrorPage({ reset }) {
  return (
    <main className="status-page">
      <div className="status-card">
        <h1>Langit sedang berawan</h1>
        <p>Terjadi kendala saat memuat halaman ini. Coba muat ulang sebentar lagi ya.</p>
        <button type="button" className="cta" onClick={() => reset?.()}>
          Coba lagi
        </button>
        <Link className="back-to-sky" href="/">Kembali ke beranda</Link>
      </div>
    </main>
  );
}
