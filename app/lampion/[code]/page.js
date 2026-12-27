import { notFound } from "next/navigation";
import { getWish } from "@/lib/store";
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
  if (!wish) return { title: "Lampion tidak ditemukan" };
  return {
    title: `Lampion harapan dari ${wish.name}`,
    description: wish.text,
    openGraph: { title: `Lampion harapan dari ${wish.name}`, description: wish.text, type: "website" },
    twitter: { card: "summary_large_image", title: `Lampion harapan dari ${wish.name}`, description: wish.text },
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
