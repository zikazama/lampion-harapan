export default function Loading() {
  return (
    <main className="status-page">
      <div className="status-card">
        <span
          className="mini-lantern big"
          style={{ background: "radial-gradient(circle at 50% 62%, rgba(255,243,196,0.95) 0%, #ffb454 55%, #ffb454 100%)" }}
          aria-hidden="true"
        />
        <p style={{ marginTop: 16 }}>Menyiapkan langit malam…</p>
      </div>
    </main>
  );
}
