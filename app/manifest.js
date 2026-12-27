export default function manifest() {
  return {
    name: "Lampion Harapan",
    short_name: "Lampion",
    description: "Tulis harapanmu, terbangkan lampionnya, dan lihat harapan orang lain melayang di langit yang sama.",
    start_url: "/",
    display: "standalone",
    background_color: "#0b1026",
    theme_color: "#0b1026",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
