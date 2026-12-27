import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#0b1026",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            width: 86,
            height: 102,
            borderRadius: "50%",
            background: "radial-gradient(circle at 50% 62%, #fff3c4 0%, #ffb454 60%, #b45f06 100%)",
            display: "flex",
          }}
        />
        <div
          style={{
            width: 40,
            height: 12,
            borderRadius: 4,
            background: "#7c3f00",
            marginTop: -4,
            display: "flex",
          }}
        />
      </div>
    ),
    size
  );
}
