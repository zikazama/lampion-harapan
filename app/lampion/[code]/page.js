import { notFound } from "next/navigation";
import { getWish } from "@/lib/store";
import { SITE_NAME } from "@/lib/site";
import LanternScene from "@/components/LanternScene";
import MusicPlayer from "@/components/MusicPlayer";
import InviteActions from "@/components/InviteActions";

export const dynamic = "force-dynamic";

async function safeGetWish(code) {
  try {
    return await getWish(code);
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }) {
  const { code } = await params;
  const wish = await safeGetWish(code);
  if (!wish) {
    return {
      title: "Lampion tidak ditemukan",
      robots: { index: false, follow: false },
    };
  }
  const title = `Lampion harapan dari ${wish.name}`;
  const ogImage = `/lampion/${wish.code}/opengraph-image`;
  return {
    title,
    description: wish.text,
    alternates: { canonical: `/lampion/${wish.code}` },
    openGraph: {
      type: "website",
      locale: "id_ID",
      siteName: SITE_NAME,
      url: `/lampion/${wish.code}`,
      title,
      description: wish.text,
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: wish.text,
      images: [ogImage],
    },
  };
}

export default async function InvitePage({ params }) {
  const { code } = await params;
  const wish = await safeGetWish(code);
  if (!wish) notFound();
  return (
    <main className="app">
      <div className="scene-stage">
        <LanternScene lanterns={[wish]} variant="card" hideHint />
      </div>
      <header className="sky-header">
        <p className="kicker">Langit malam ini</p>
        <p className="caption">End of <s className="world">world</s> year</p>
        <p className="status">Seseorang menerbangkan lampion ini untukmu.</p>
      </header>
      <div className="top-actions">
        <MusicPlayer />
      </div>
      <InviteActions wish={wish} />
    </main>
  );
}
