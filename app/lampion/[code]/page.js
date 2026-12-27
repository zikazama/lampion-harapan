import { notFound } from "next/navigation";
import { getWish } from "@/lib/store";
import { AUTHOR_NAME, AUTHOR_URL, SITE_NAME } from "@/lib/site";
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
        <a
          className="pill-btn author-pill-link"
          href={AUTHOR_URL}
          target="_blank"
          rel="noreferrer"
          title={`Dibuat oleh ${AUTHOR_NAME}`}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
          <span className="pill-label">Dibuat oleh {AUTHOR_NAME}</span>
        </a>
        <MusicPlayer />
      </div>
      <InviteActions wish={wish} />
    </main>
  );
}
