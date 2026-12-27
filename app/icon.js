import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: 7,
          background: "#0b1026",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            width: 15,
            height: 18,
            borderRadius: "50%",
            background: "radial-gradient(circle at 50% 62%, #fff3c4 0%, #ffb454 62%, #b45f06 100%)",
            display: "flex",
          }}
        />
        <div
          style={{
            width: 8,
            height: 3,
            borderRadius: 1.5,
            background: "#7c3f00",
            marginTop: -1,
            display: "flex",
          }}
        />
      </div>
    ),
    size
  );
}
