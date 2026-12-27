"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { drawCard } from "@/lib/card";
import { REPORT_REASONS } from "@/lib/moderation";
import { loadAmenedCodes, markAmened } from "@/lib/mine-storage";

function formatTanggalPanjang(iso) {
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(t);
}

export default function InviteActions({ wish }) {
  const [amenCount, setAmenCount] = useState(wish.amenCount || 0);
  const [amened, setAmened] = useState(false);
  const [amenBusy, setAmenBusy] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0].id);
  const [reportBusy, setReportBusy] = useState(false);
  const [reportDone, setReportDone] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    setAmened(loadAmenedCodes().has(String(wish.code).toUpperCase()));
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [wish.code]);

  const getLink = () =>
    typeof window !== "undefined" ? `${window.location.origin}/lampion/${wish.code}` : `/lampion/${wish.code}`;

  async function salinLink() {
    try {
      await navigator.clipboard.writeText(getLink());
      setCopiedLink(true);
      setFeedback("Link undangan berhasil disalin.");
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setFeedback("Gagal menyalin otomatis. Salin alamat halaman dari bilah browser ya.");
    }
  }

  async function bagikan() {
    const url = getLink();
    const text = `Lihat lampion harapan dari ${wish.name}: "${wish.text}"`;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: `Lampion dari ${wish.name}`, text, url });
        return;
      } catch (e) {
        if (e?.name === "AbortError") return;
      }
    }
    salinLink();
  }

  function unduhKartu() {
    const canvas = drawCard(document.createElement("canvas"), wish, getLink());
    const a = document.createElement("a");
    a.download = `lampion-${wish.code}.png`;
    a.href = canvas.toDataURL("image/png");
    a.click();
  }

  async function aminkan() {
    if (amened || amenBusy) return;
    setAmenBusy(true);
    setFeedback("");
    try {
      const res = await fetch(`/api/wishes/${wish.code}/amen`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Gagal mengaminkan harapan.");
      setAmenCount(data.amenCount ?? amenCount + 1);
      setAmened(true);
      markAmened(wish.code);
      if (data.alreadyAmened) {
        setFeedback("Kamu sudah mengaminkan harapan ini sebelumnya.");
      }
    } catch (e) {
      setFeedback(e.message);
    } finally {
      setAmenBusy(false);
    }
  }

  async function kirimLaporan(e) {
    e.preventDefault();
    setReportBusy(true);
    setFeedback("");
    try {
      const res = await fetch(`/api/wishes/${wish.code}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reportReason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Gagal mengirim laporan.");
      setReportDone(true);
      setReportOpen(false);
      setFeedback(
        data.duplicate
          ? "Kamu sudah pernah melaporkan lampion ini."
          : "Terima kasih, laporanmu sudah dicatat untuk ditinjau."
      );
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setReportBusy(false);
    }
  }

  const shareText = encodeURIComponent(`Lihat lampion harapan dari ${wish.name}: "${wish.text}" ${getLink()}`);

  return (
    <section className="invite-info">
      <p className="wish">“{wish.text}”</p>
      <p className="from">
        dari {wish.name} · {formatTanggalPanjang(wish.createdAt)} · {wish.code}
      </p>

      <div className="invite-actions-grid">
        <button
          type="button"
          className={`ghost amen-btn ${amened ? "amened" : ""}`}
          onClick={aminkan}
          disabled={amened || amenBusy}
        >
          {amened ? "Diaminkan" : "Aminkan"} ({amenCount})
        </button>
        <button type="button" className="ghost" onClick={unduhKartu}>
          Unduh kartu
        </button>
        <button type="button" className="ghost" onClick={salinLink}>
          {copiedLink ? "Link tersalin" : "Salin link"}
        </button>
        <button type="button" className="ghost" onClick={bagikan}>
          Bagikan
        </button>
      </div>

      <div className="share-links">
        <a href={`https://wa.me/?text=${shareText}`} target="_blank" rel="noreferrer">
          WhatsApp
        </a>
        <span aria-hidden="true">·</span>
        <a href={`https://www.threads.net/intent/post?text=${shareText}`} target="_blank" rel="noreferrer">
          Threads
        </a>
        {!reportDone && (
          <>
            <span aria-hidden="true">·</span>
            <button type="button" className="text-link-btn" onClick={() => setReportOpen((v) => !v)}>
              Laporkan
            </button>
          </>
        )}
      </div>

      {reportOpen && (
        <form className="report-inline" onSubmit={kirimLaporan}>
          <label htmlFor="report-reason" className="sr-only">Alasan laporan</label>
          <select
            id="report-reason"
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
          >
            {REPORT_REASONS.map((r) => (
              <option key={r.id} value={r.id}>{r.label}</option>
            ))}
          </select>
          <button type="submit" className="btn-danger" disabled={reportBusy}>
            {reportBusy ? "Mengirim…" : "Kirim"}
          </button>
          <button type="button" className="btn-cancel" onClick={() => setReportOpen(false)}>
            Batal
          </button>
        </form>
      )}

      {feedback && <p className="invite-feedback" role="status">{feedback}</p>}

      <Link className="cta" href="/">Terbangkan harapanmu juga</Link>
    </section>
  );
}
