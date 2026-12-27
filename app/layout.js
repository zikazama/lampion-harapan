import { Marcellus, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const marcellus = Marcellus({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-display-face",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-ui-face",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Lampion Harapan",
    template: "%s | Lampion Harapan",
  },
  description:
    "Tulis harapanmu, terbangkan lampionnya, dan lihat harapan orang lain melayang di langit yang sama.",
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "Lampion Harapan",
    title: "Lampion Harapan",
    description:
      "Tulis harapanmu, terbangkan lampionnya, dan lihat harapan orang lain melayang di langit yang sama.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Lampion Harapan",
    description:
      "Tulis harapanmu, terbangkan lampionnya, dan lihat harapan orang lain melayang di langit yang sama.",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b1026",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={`${marcellus.variable} ${plusJakartaSans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
