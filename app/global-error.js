"use client";

export default function GlobalError({ reset }) {
  return (
    <html lang="id">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 20,
          background: "#0b1026",
          color: "#fff4e0",
          fontFamily: "system-ui, -apple-system, sans-serif",
          textAlign: "center",
        }}
      >
        <div
          style={{
            maxWidth: 400,
            width: "100%",
            background: "rgba(18, 24, 57, 0.94)",
            borderRadius: 28,
            padding: 28,
            boxShadow: "inset 0 0 0 1px rgba(255,244,224,0.14)",
          }}
        >
          <h1 style={{ fontSize: "1.5rem", marginBottom: 8 }}>Langit sedang berawan</h1>
          <p style={{ color: "#a7aed0", lineHeight: 1.6, marginBottom: 20 }}>
            Ada kendala tak terduga. Coba muat ulang aplikasinya ya.
          </p>
          <button
            type="button"
            onClick={() => reset?.()}
            style={{
              width: "100%",
              border: 0,
              borderRadius: 999,
              padding: "14px 20px",
              background: "#ffb454",
              color: "#3a1e05",
              fontWeight: 800,
              fontSize: "1rem",
              cursor: "pointer",
            }}
          >
            Muat ulang
          </button>
        </div>
      </body>
    </html>
  );
}
