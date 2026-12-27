import Link from "next/link";

export default function NotFound() {
  return (
    <main className="status-page">
      <div className="status-card">
        <span className="mini-lantern big" style={{ background: "radial-gradient(circle at 50% 62%, rgba(255,243,196,0.95) 0%, #ffb454 55%, #ffb454 100%)" }} aria-hidden="true" />
        <h1>Lampion tidak ditemukan</h1>
        <p>
          Mungkin lampion ini sudah diturunkan dari langit, atau kode undangannya belum tepat.
        </p>
        <Link className="cta" href="/">Kembali ke langit</Link>
      </div>
    </main>
  );
}
