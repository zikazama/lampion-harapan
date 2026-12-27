import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Lampion Harapan — Tulis dan terbangkan harapanmu";

const STARS = Array.from({ length: 64 }, (_, i) => ({
  left: (i * 179) % 1200,
  top: (i * 97) % 520,
  s: 2 + (i % 3),
  o: 0.3 + ((i * 41) % 65) / 100,
}));

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "column",
          background: "linear-gradient(180deg, #0b1026 0%, #171238 58%, #2a1a4e 100%)",
          position: "relative",
          fontFamily: "sans-serif",
          color: "#fff4e0",
        }}
      >
        {STARS.map((st, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: st.left,
              top: st.top,
              width: st.s,
              height: st.s,
              borderRadius: "50%",
              background: "#ffffff",
              opacity: st.o,
              display: "flex",
            }}
          />
        ))}
        <div
          style={{
            position: "absolute",
            left: 1030,
            top: 56,
            width: 78,
            height: 78,
            borderRadius: "50%",
            background: "#f5efdc",
            boxShadow: "0 0 80px rgba(245,239,220,0.65)",
            display: "flex",
          }}
        />
        <div
          style={{
            width: 190,
            height: 220,
            borderRadius: "50%",
            background: "linear-gradient(90deg, #8a4a12 0%, #ffb454 50%, #7d400c 100%)",
            boxShadow: "0 0 110px rgba(255,180,84,0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 28,
          }}
        >
          <div
            style={{
              width: 80,
              height: 80,
              borderRadius: "50%",
              background: "rgba(255,244,210,0.55)",
              display: "flex",
            }}
          />
        </div>
        <div style={{ fontSize: 64, fontWeight: 700, letterSpacing: "-0.02em", display: "flex" }}>
          Lampion Harapan
        </div>
        <div
          style={{
            fontSize: 28,
            color: "#ffd27a",
            marginTop: 14,
            maxWidth: 780,
            textAlign: "center",
            display: "flex",
          }}
        >
          Tulis harapanmu, terbangkan lampionnya, dan lihat harapan orang lain melayang di langit yang sama.
        </div>
      </div>
    ),
    size
  );
}
