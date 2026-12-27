"use client";

function shade(hex, f) {
  const n = parseInt(String(hex || "").replace("#", ""), 16);
  if (Number.isNaN(n)) return "#ffb454";
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

function isDarkText(hex) {
  const n = parseInt(String(hex || "").replace("#", ""), 16);
  if (Number.isNaN(n)) return true;
  const lum = (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  return lum < 0.55;
}

const FALLBACK_STARS = Array.from({ length: 28 }, (_, i) => ({
  left: `${(i * 37 + 11) % 96}%`,
  top: `${(i * 23 + 7) % 72}%`,
  size: `${2 + (i % 3)}px`,
  delay: `${(i % 7) * 0.45}s`,
}));

export default function LanternFallback2D({ mainWish, flying = false, variant = "hero", browse = false, reason = "" }) {
  const color = mainWish?.lanternColor || "#ffb454";
  const textColor = mainWish?.textColor || "#5b2a12";
  const text = mainWish?.text?.trim() || "Tulis harapanmu…";
  const dark = isDarkText(textColor);

  return (
    <div className={`fallback2d fallback2d-${variant}`} aria-hidden="false">
      <div className="fallback2d-stars" aria-hidden="true">
        {FALLBACK_STARS.map((st, idx) => (
          <i
            key={idx}
            style={{
              left: st.left,
              top: st.top,
              width: st.size,
              height: st.size,
              animationDelay: st.delay,
            }}
          />
        ))}
      </div>

      {!browse && mainWish && (
        <div className={`fallback2d-lantern-wrap ${flying ? "is-flying" : ""}`}>
          <div
            className="fallback2d-glow"
            style={{
              background: `radial-gradient(circle, ${color}88 0%, ${color}22 48%, transparent 72%)`,
            }}
          />
          <div className="fallback2d-cap top" />
          <div
            className="fallback2d-body"
            style={{
              background: `linear-gradient(90deg, ${shade(color, 0.52)} 0%, ${shade(color, 1.04)} 36%, ${shade(color, 1.18)} 50%, ${shade(color, 0.94)} 72%, ${shade(color, 0.48)} 100%)`,
              boxShadow: `0 0 42px ${color}66, inset 0 -24px 36px rgba(255, 224, 150, 0.48)`,
            }}
          >
            <span className="fallback2d-ribs" aria-hidden="true" />
            <p
              className="fallback2d-text"
              style={{
                color: textColor,
                textShadow: dark
                  ? "0 0 12px rgba(255,250,232,0.92), 0 0 4px rgba(255,250,232,0.95)"
                  : "0 0 12px rgba(8,6,26,0.92), 0 0 4px rgba(8,6,26,0.95)",
              }}
            >
              {text}
            </p>
          </div>
          <div className="fallback2d-cap bottom" />
          <div className="fallback2d-flame" aria-hidden="true" />
          <div className="fallback2d-string" aria-hidden="true">
            <span className="fallback2d-tag" />
          </div>
        </div>
      )}

      {reason && (
        <div className="scene-fallback-badge" role="status">
          {reason}
        </div>
      )}
    </div>
  );
}
