import { ImageResponse } from "next/og";
import { getWish } from "@/lib/store";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Kartu lampion harapan";

function shade(hex, f) {
  const n = parseInt(String(hex).replace("#", ""), 16);
  if (Number.isNaN(n)) return hex;
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}
function luminance(hex) {
  const n = parseInt(String(hex).replace("#", ""), 16);
  if (Number.isNaN(n)) return 0.5;
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
}

async function safeGetWish(code) {
  try {
    return await getWish(code);
  } catch {
    return null;
  }
}

const STARS = Array.from({ length: 70 }, (_, i) => ({
  left: (i * 173) % 1200,
  top: (i * 97) % 560,
  s: 2 + (i % 3),
  o: 0.35 + ((i * 37) % 60) / 100,
}));
const BG = [
  { left: 90, top: 120, w: 86, c: "#ff8fa3" },
  { left: 1010, top: 210, w: 64, c: "#8ecae6" },
  { left: 180, top: 400, w: 52, c: "#ffd93d" },
  { left: 950, top: 430, w: 92, c: "#e0aaff" },
];

function MiniLantern({ left, top, w, c }) {
  return (
    <div style={{ position: "absolute", left, top, display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div
        style={{
          width: w,
          height: w * 1.16,
          borderRadius: "50%",
          background: `linear-gradient(90deg, ${shade(c, 0.45)}, ${shade(c, 1.12)} 50%, ${shade(c, 0.42)})`,
          boxShadow: `0 0 ${w * 0.7}px rgba(255,196,107,0.55)`,
          display: "flex",
        }}
      />
      <div style={{ width: 2, height: w * 0.35, background: "rgba(216,201,163,0.9)", display: "flex" }} />
      <div
        style={{
          width: w * 0.26,
          height: w * 0.48,
          background: "#c1272d",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div style={{ width: w * 0.16, height: w * 0.38, background: "#f2c14e", display: "flex" }} />
      </div>
    </div>
  );
}

export default async function OpengraphImage({ params }) {
  const { code } = await params;
  const wish = await safeGetWish(code);
  const text = wish?.text || "Lampion Harapan";
  const name = wish?.name || "";
  const lanternColor = wish?.lanternColor || "#ffb454";
  const textColor = wish?.textColor || "#5b2a12";
  const darkText = luminance(textColor) < 0.55;
  const wordUnits = (w) =>
    [...w].reduce((a, ch) => a + ("MWmw".includes(ch) ? 0.95 : "iljtfI.,'".includes(ch) ? 0.32 : 0.62), 0);
  const longest = Math.max(1, ...text.split(/\s+/).filter(Boolean).map(wordUnits));
  const tier = text.length > 110 ? 26 : text.length > 70 ? 30 : text.length > 42 ? 34 : 40;
  const wishFontSize = Math.max(15, Math.min(tier, Math.floor(292 / longest)));
  const nameFontSize = Math.max(14, Math.min(24, Math.floor(292 / Math.max(1, wordUnits(name) + 1.2))));
  const halo = darkText
    ? "0 0 18px rgba(255,250,232,0.95), 0 0 6px rgba(255,250,232,0.95)"
    : "0 0 18px rgba(8,6,26,0.92), 0 0 6px rgba(8,6,26,0.92)";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(180deg, #060a1e, #232a5e)",
          fontFamily: "sans-serif",
          position: "relative",
          overflow: "hidden",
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
            left: 1040,
            top: 56,
            width: 76,
            height: 76,
            borderRadius: "50%",
            background: "#f5efdc",
            boxShadow: "0 0 70px rgba(245,239,220,0.65)",
            display: "flex",
          }}
        />
        {BG.map((b, i) => (
          <MiniLantern key={i} {...b} />
        ))}
        {/* Lengkungan Bumi: halo atmosfer biru, laut safir-toska, benua hijau berlapis, awan & lampu kota */}
        <div
          style={{
            position: "absolute",
            left: -520,
            bottom: -1575,
            width: 2240,
            height: 1775,
            borderRadius: "50%",
            background: "radial-gradient(circle at 50% 42%, #1d7ca1 0%, #0e4675 34%, #062146 66%, #03122b 100%)",
            boxShadow: "0 -14px 70px rgba(94, 186, 255, 0.65), inset 0 6px 14px rgba(154, 224, 255, 0.72)",
            display: "flex",
            overflow: "hidden",
          }}
        >
          {/* Perairan dangkal toska + benua kiri */}
          <div
            style={{
              position: "absolute",
              left: 410,
              top: 56,
              width: 520,
              height: 190,
              borderRadius: "48% 52% 44% 56%",
              background: "radial-gradient(circle, rgba(64,190,196,0.52), rgba(24,118,148,0) 74%)",
              display: "flex",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 455,
              top: 72,
              width: 420,
              height: 165,
              borderRadius: "62% 38% 55% 45%",
              background: "linear-gradient(155deg, #439a58 0%, #246f3d 48%, #133f26 100%)",
              boxShadow: "inset 18px 10px 26px rgba(114, 184, 118, 0.32)",
              display: "flex",
            }}
          />
          {/* Perairan dangkal toska + benua kanan */}
          <div
            style={{
              position: "absolute",
              right: 380,
              top: 66,
              width: 510,
              height: 185,
              borderRadius: "56% 44% 48% 52%",
              background: "radial-gradient(circle, rgba(64,190,196,0.5), rgba(24,118,148,0) 74%)",
              display: "flex",
            }}
          />
          <div
            style={{
              position: "absolute",
              right: 430,
              top: 86,
              width: 400,
              height: 160,
              borderRadius: "42% 58% 46% 54%",
              background: "linear-gradient(160deg, #3c8f50 0%, #1f6437 52%, #113a23 100%)",
              boxShadow: "inset -14px 10px 24px rgba(114, 184, 118, 0.28)",
              display: "flex",
            }}
          />
          {/* Kepulauan kecil di tengah */}
          <div
            style={{
              position: "absolute",
              left: 1030,
              top: 32,
              width: 170,
              height: 52,
              borderRadius: "52% 48% 60% 40%",
              background: "linear-gradient(155deg, #429758, #1e6136)",
              boxShadow: "0 0 22px rgba(64,190,196,0.45)",
              display: "flex",
            }}
          />
          {/* Pita awan tipis */}
          <div
            style={{
              position: "absolute",
              left: 760,
              top: 40,
              width: 300,
              height: 28,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(228,240,255,0.4), rgba(228,240,255,0) 72%)",
              display: "flex",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 1180,
              top: 58,
              width: 260,
              height: 24,
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(228,240,255,0.34), rgba(228,240,255,0) 72%)",
              display: "flex",
            }}
          />
          {/* Lampu kota hangat */}
          {[
            [635, 112], [682, 126], [718, 116], [755, 134],
            [1440, 124], [1482, 112], [1524, 130], [1568, 120],
            [1092, 54], [1124, 58],
          ].map(([cx, cy], i) => (
            <div
              key={i}
              style={{
                position: "absolute",
                left: cx,
                top: cy,
                width: 5,
                height: 5,
                borderRadius: "50%",
                background: "#ffd58a",
                boxShadow: "0 0 12px #ffb454",
                display: "flex",
              }}
            />
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div
            style={{
              position: "relative",
              width: 420,
              height: 487,
              borderRadius: "50%",
              background: `linear-gradient(90deg, ${shade(lanternColor, 0.42)} 0%, ${shade(lanternColor, 0.92)} 28%, ${shade(lanternColor, 1.16)} 50%, ${shade(lanternColor, 0.9)} 74%, ${shade(lanternColor, 0.4)} 100%)`,
              boxShadow: "0 0 110px rgba(255,196,107,0.55), inset -18px 0 34px rgba(190,215,255,0.35)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              padding: "56px 64px",
              textAlign: "center",
              overflow: "hidden",
            }}
          >
            {[0.22, 0.36, 0.5, 0.64, 0.78].map((f) => (
              <div
                key={f}
                style={{
                  position: "absolute",
                  left: 420 * f,
                  top: 0,
                  width: 3,
                  height: 487,
                  background: "rgba(90,45,0,0.28)",
                  display: "flex",
                }}
              />
            ))}
            <div
              style={{
                position: "absolute",
                left: 70,
                top: 46,
                width: 190,
                height: 150,
                borderRadius: "50%",
                background: "radial-gradient(circle, rgba(255,255,255,0.55), rgba(255,255,255,0) 70%)",
                display: "flex",
              }}
            />
            <div
              style={{
                position: "absolute",
                left: 60,
                top: 120,
                width: 300,
                height: 250,
                borderRadius: "50%",
                background: darkText
                  ? "radial-gradient(circle, rgba(255,248,225,0.62), rgba(255,248,225,0) 72%)"
                  : "radial-gradient(circle, rgba(10,8,30,0.45), rgba(10,8,30,0) 72%)",
                display: "flex",
              }}
            />
            <div
              style={{
                fontSize: wishFontSize,
                wordBreak: "keep-all",
                lineHeight: 1.3,
                fontWeight: 700,
                color: textColor,
                textShadow: halo,
                display: "flex",
              }}
            >
              {text}
            </div>
            {name ? (
              <div
                style={{
                  fontSize: nameFontSize,
                  wordBreak: "keep-all",
                  marginTop: 20,
                  fontWeight: 700,
                  color: textColor,
                  textShadow: halo,
                  display: "flex",
                }}
              >
                {`— ${name}`}
              </div>
            ) : null}
          </div>
          <div style={{ width: 3, height: 34, background: "rgba(216,201,163,0.9)", display: "flex" }} />
          <div
            style={{
              width: 52,
              height: 86,
              background: "#c1272d",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div style={{ width: 34, height: 68, background: "#f2c14e", display: "flex" }} />
          </div>
        </div>
      </div>
    ),
    size
  );
}
