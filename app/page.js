"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import LanternScene from "@/components/LanternScene";
import MusicPlayer from "@/components/MusicPlayer";
import Modal from "@/components/Modal";
import { drawCard } from "@/lib/card";
import { REPORT_REASONS } from "@/lib/moderation";
import {
  AUTHOR_NAME,
  AUTHOR_URL,
  canDeleteWish,
  DELETE_WINDOW_MINUTES,
  formatShareCaption,
  getDeleteWindowRemainingMs,
  SITE_NAME,
} from "@/lib/site";
import {
  addMineEntry,
  exportMineBackup,
  getMineToken,
  importMineBackup,
  loadAmenedCodes,
  loadMineCodes,
  markAmened,
  removeMineEntry,
} from "@/lib/mine-storage";

const LANTERN_COLORS = [
  ["#ffb454", "Amber"], ["#ff7a59", "Koral"], ["#ff5d8f", "Mawar"], ["#c77dff", "Ungu"],
  ["#4cc9f0", "Langit"], ["#2ec4b6", "Toska"], ["#95d5b2", "Mint"], ["#fff1d6", "Kertas"],
];
const TEXT_COLORS = [
  ["#5b2a12", "Cokelat"], ["#ffffff", "Putih"], ["#1d2440", "Navy"],
  ["#7f1d3a", "Anggur"], ["#0f5132", "Hijau tua"], ["#111111", "Hitam"],
];
const PAGE_SIZE = 10;
const BG_POLL_MS = 8000;
const BG_CAP_MOBILE = 15;
const BG_CAP_DESKTOP = 30;
const MAX_TEXT = 120;
const MAX_NAME = 30;
const FALLBACK_ENCOURAGEMENT =
  "Lampionmu menyala terang malam ini. Semoga yang kamu harapkan makin dekat, satu hari dalam satu waktu.";

function formatWaktu(iso, now = Date.now()) {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const detik = Math.floor((now - t) / 1000);
  if (detik < 60) return "baru saja";
  const menit = Math.floor(detik / 60);
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.floor(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(t));
}
function formatTanggalPanjang(iso) {
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(t);
}
function newSeed() {
  return Math.random().toString(36).slice(2, 10);
}
function luminance(hex) {
  const n = parseInt(String(hex).replace("#", ""), 16);
  if (Number.isNaN(n)) return 0.5;
  const f = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
}
function contrastRatio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
function miniLanternStyle(color) {
  return {
    background: `radial-gradient(circle at 50% 62%, rgba(255,243,196,0.95) 0%, ${color} 55%, ${color} 100%)`,
  };
}

const ICONS = {
  flame: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
    </svg>
  ),
  sparkles: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
      <path d="M20 3v4" /><path d="M22 5h-4" /><path d="M4 17v2" /><path d="M5 18H3" />
    </svg>
  ),
  heart: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  ),
  key: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 18v3c0 .6.4 1 1 1h4v-3h3v-3h2l1.4-1.4a6.5 6.5 0 1 0-4-4Z" />
      <circle cx="16.5" cy="7.5" r=".5" fill="currentColor" />
    </svg>
  ),
  trash: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <line x1="10" x2="10" y1="11" y2="17" /><line x1="14" x2="14" y1="11" y2="17" />
    </svg>
  ),
  x: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 6 6 18" /><path d="m6 6 12 12" />
    </svg>
  ),
  download: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" /><line x1="12" x2="12" y1="15" y2="3" />
    </svg>
  ),
  copy: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  ),
  share: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
      <line x1="8.59" x2="15.42" y1="13.51" y2="17.49" /><line x1="15.41" x2="8.59" y1="6.51" y2="10.49" />
    </svg>
  ),
  link: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  ),
  search: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
    </svg>
  ),
  user: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  ),
  arrowLeft: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m15 18-6-6 6-6" />
    </svg>
  ),
};
const TAB_ICONS = { terbang: ICONS.flame, jelajah: ICONS.sparkles, harapanku: ICONS.heart };

export default function Home() {
  const [tab, setTab] = useState("terbang");
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [lanternColor, setLanternColor] = useState(LANTERN_COLORS[0][0]);
  const [textColor, setTextColor] = useState(TEXT_COLORS[0][0]);
  const [sending, setSending] = useState(false);
  const [flying, setFlying] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const cooldownActive = cooldown > 0;
  const flyTimerRef = useRef(null);

  useEffect(() => {
    if (!cooldownActive) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldownActive]);

  useEffect(() => {
    return () => {
      if (flyTimerRef.current) clearTimeout(flyTimerRef.current);
    };
  }, []);

  const [invite, setInvite] = useState(null);
  const [encouragement, setEncouragement] = useState(null);
  const [detail, setDetail] = useState(null);
  const [openInvite, setOpenInvite] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [authorOpen, setAuthorOpen] = useState(false);
  const [panelHidden, setPanelHidden] = useState(false);
  const [sheetSize, setSheetSize] = useState("normal"); // "peek" | "normal" | "expanded"
  const SHEET_HEIGHT_FRAC = { peek: 0.28, normal: 0.56, expanded: 0.82 };
  const cycleSheet = () =>
    setSheetSize((cur) => (cur === "normal" ? "expanded" : cur === "expanded" ? "peek" : "normal"));
  const anyCardOpen = Boolean(invite || detail);
  const [mine, setMine] = useState([]);
  const [loadingMine, setLoadingMine] = useState(true);
  const [notice, setNotice] = useState("");
  const [noticeKind, setNoticeKind] = useState("ok"); // "ok" | "err"
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deletingCode, setDeletingCode] = useState(null);
  const [spotlight, setSpotlight] = useState(null);
  const [hoverWish, setHoverWish] = useState(null);
  const [transition, setTransition] = useState({ key: 0, type: "enter", departing: null, origin: null });
  const transitionKeyRef = useRef(0);
  const nextTransition = useCallback((type, departing = null, origin = null) => {
    transitionKeyRef.current += 1;
    setTransition({ key: transitionKeyRef.current, type, departing, origin });
  }, []);

  // State Jelajah: pencarian, filter warna, urutan terbaru / acak.
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [colorFilter, setColorFilter] = useState("");
  const [sortMode, setSortMode] = useState("latest"); // "latest" | "random"
  const [others, setOthers] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOthers, setLoadingOthers] = useState(false);
  const [othersError, setOthersError] = useState(false);
  const pageRef = useRef({ seed: newSeed(), offset: 0, total: 0, loading: false });
  const [latestOthers, setLatestOthers] = useState([]);
  const [totalOthersCount, setTotalOthersCount] = useState(0);
  const [skyLoaded, setSkyLoaded] = useState(false);
  const [bgCap, setBgCap] = useState(BG_CAP_MOBILE);
  const sentinelRef = useRef(null);
  const panelScrollRef = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => setSearchQuery(searchInput.trim()), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const draft = useMemo(
    () => ({ text, lanternColor, textColor }),
    [text, lanternColor, textColor]
  );
  const contrast = contrastRatio(lanternColor, textColor);
  const lowContrast = contrast < 2.2;

  const showNotice = useCallback((msg, kind = "ok") => {
    setNotice(msg);
    setNoticeKind(kind);
  }, []);

  // Batch fetch untuk Harapanku (1 request, bukan N+1).
  const refreshMine = useCallback(async () => {
    const codes = loadMineCodes();
    if (!codes.length) {
      setMine([]);
      setLoadingMine(false);
      return;
    }
    try {
      const res = await fetch(`/api/wishes?codes=${encodeURIComponent(codes.slice(-50).join(","))}`);
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.wishes)) {
        setMine([...data.wishes].reverse());
      }
    } catch {
      // biarkan daftar sebelumnya jika jaringan bermasalah
    } finally {
      setLoadingMine(false);
    }
  }, []);

  const fetchOthersPage = useCallback(
    async ({ seed, offset, append, sort = sortMode, q = searchQuery, color = colorFilter }) => {
      const exclude = loadMineCodes().join(",");
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(offset),
        seed,
        sort,
        exclude,
      });
      if (q) params.set("q", q);
      if (color) params.set("color", color);
      const res = await fetch(`/api/wishes?${params.toString()}`).catch(() => null);
      const data = res ? await res.json().catch(() => null) : null;
      if (!res?.ok || !data || !Array.isArray(data.wishes)) {
        setOthersError(true);
        return;
      }
      setOthersError(false);
      pageRef.current = {
        seed: data.seed,
        offset: data.nextOffset,
        total: data.totalOthers,
        loading: false,
      };
      setHasMore(data.hasMore);
      setOthers((prev) => {
        if (!append) return data.wishes;
        const seen = new Set(prev.map((w) => w.code));
        return [...prev, ...data.wishes.filter((w) => w.code && !seen.has(w.code))];
      });
    },
    [sortMode, searchQuery, colorFilter]
  );

  const resetOthers = useCallback(
    async (overrideSort) => {
      const sort = overrideSort || sortMode;
      pageRef.current.loading = true;
      setLoadingOthers(true);
      await fetchOthersPage({ seed: newSeed(), offset: 0, append: false, sort });
      pageRef.current.loading = false;
      setLoadingOthers(false);
    },
    [fetchOthersPage, sortMode]
  );

  const loadMoreOthers = useCallback(async () => {
    const p = pageRef.current;
    if (p.loading || p.total === 0 || p.offset >= p.total) return;
    p.loading = true;
    setLoadingOthers(true);
    await fetchOthersPage({ seed: p.seed, offset: p.offset, append: true });
    pageRef.current.loading = false;
    setLoadingOthers(false);
  }, [fetchOthersPage]);

  useEffect(() => {
    refreshMine();
  }, [refreshMine]);

  useEffect(() => {
    resetOthers();
  }, [resetOthers]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const apply = () => setBgCap(mq.matches ? BG_CAP_MOBILE : BG_CAP_DESKTOP);
    apply();
    mq.addEventListener?.("change", apply);
    return () => mq.removeEventListener?.("change", apply);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const fetchLatest = async () => {
      if (document.hidden) return;
      const exclude = loadMineCodes().join(",");
      const res = await fetch(`/api/wishes?latest=${BG_CAP_DESKTOP}&exclude=${encodeURIComponent(exclude)}`).catch(() => null);
      const data = res?.ok ? await res.json().catch(() => null) : null;
      if (!cancelled) {
        if (Array.isArray(data?.wishes)) setLatestOthers(data.wishes);
        if (typeof data?.totalOthers === "number") setTotalOthersCount(data.totalOthers);
        setSkyLoaded(true);
      }
    };
    fetchLatest();
    const timer = setInterval(fetchLatest, BG_POLL_MS);
    const onVisible = () => {
      if (!document.hidden) fetchLatest();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => {
    if (tab !== "jelajah") return;
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && hasMore) loadMoreOthers();
      },
      { root: panelScrollRef.current, rootMargin: "320px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [tab, hasMore, others.length, loadMoreOthers]);

  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  // Untuk sort="latest" tanpa filter aktif, gabungkan lampion baru dari polling di atas.
  // Untuk sort="random" (atau saat search/filter aktif), pertahankan urutan murni dari server
  // agar daftar tidak melompat-lompat saat scroll.
  const hasFilter = Boolean(searchQuery || colorFilter);
  const jelajahList = useMemo(() => {
    if (sortMode === "random" || hasFilter) return others;
    const seen = new Set();
    const merged = [];
    for (const w of [...latestOthers, ...others]) {
      if (w?.code && !seen.has(w.code)) {
        seen.add(w.code);
        merged.push(w);
      }
    }
    return merged.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [sortMode, hasFilter, latestOthers, others]);

  const updateWishAmenLocal = useCallback((code, amenCount) => {
    const patch = (arr) => arr.map((w) => (w.code === code ? { ...w, amenCount } : w));
    setOthers(patch);
    setLatestOthers(patch);
    setMine(patch);
    setSpotlight((prev) => (prev && prev.wish.code === code ? { ...prev, wish: { ...prev.wish, amenCount } } : prev));
    setDetail((prev) => (prev && prev.code === code ? { ...prev, amenCount } : prev));
    setInvite((prev) => (prev && prev.code === code ? { ...prev, amenCount } : prev));
  }, []);

  const mainWish =
    spotlight?.wish ||
    (tab === "terbang" ? draft : tab === "harapanku" ? mine[0] || null : null);
  const backgroundWishes = latestOthers
    .filter((w) => w.code !== mainWish?.code)
    .slice(0, bgCap);
  const shownTotal = Math.max(totalOthersCount, latestOthers.length);
  const skyStatus = !skyLoaded
    ? "Menyiapkan langit…"
    : shownTotal > 0
      ? `${shownTotal} lampion orang lain sedang melayang`
      : "Jadilah lampion pertama yang terbang";

  function currentMainWish() {
    if (spotlight) return spotlight.wish;
    if (tab === "terbang") return draft;
    if (tab === "harapanku") return mine[0] || null;
    return null;
  }

  function switchTab(next) {
    if (next === tab) return;
    const departing = currentMainWish();
    setSpotlight(null);
    setHoverWish(null);
    setConfirmDelete(null);
    if (next === "jelajah") nextTransition("depart", departing);
    else if (next === "terbang") nextTransition("enter");
    else nextTransition("depart-enter", departing);
    setTab(next);
    panelScrollRef.current?.scrollTo({ top: 0 });
  }

  const showInSky = useCallback(
    (wish, kind, origin = null) => {
      setSpotlight({ wish, kind });
      setHoverWish(null);
      nextTransition("spotlight", null, origin);
    },
    [nextTransition]
  );

  function closeSpotlight() {
    if (!spotlight) return;
    if (panelHidden && tab !== "jelajah") {
      nextTransition("depart", spotlight.wish);
      setSpotlight(null);
      setTab("jelajah");
      return;
    }
    if (tab === "jelajah") nextTransition("depart", spotlight.wish);
    else nextTransition("none");
    setSpotlight(null);
  }

  async function terbangkan() {
    setError("");
    if (!text.trim()) {
      setError("Tulis dulu harapanmu ya.");
      return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/wishes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || "Seseorang",
          text: text.trim(),
          lanternColor,
          textColor,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429) {
        const wait = data.retryAfterSeconds || Number(res.headers.get("Retry-After")) || 60;
        setCooldown(wait);
        throw new Error("rate-limited");
      }
      if (!res.ok) throw new Error(data.error || "Gagal menerbangkan lampion.");

      const wish = data.wish;
      const deleteToken = data.deleteToken || "";
      addMineEntry(wish.code, deleteToken);

      const encPromise = fetch("/api/encouragement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: wish.code, deleteToken }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => d?.message || FALLBACK_ENCOURAGEMENT)
        .catch(() => FALLBACK_ENCOURAGEMENT);

      setSending(false);
      setFlying(true);
      const delay = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? 2400 : 4600;
      if (flyTimerRef.current) clearTimeout(flyTimerRef.current);
      flyTimerRef.current = setTimeout(() => {
        setFlying(false);
        setText("");
        refreshMine();
        resetOthers();
        setEncouragement({ message: null, wish });
        encPromise.then((message) =>
          setEncouragement((prev) =>
            prev && prev.wish.code === wish.code ? { message, wish: prev.wish } : prev
          )
        );
      }, delay);
    } catch (e) {
      setSending(false);
      if (e.message !== "rate-limited") setError(e.message);
    }
  }

  async function hapus(wish) {
    if (!canDeleteWish(wish.createdAt)) {
      setConfirmDelete(null);
      showNotice(
        `Lampion yang sudah lebih dari ${DELETE_WINDOW_MINUTES} menit tidak bisa dihapus.`,
        "err"
      );
      return;
    }
    const token = getMineToken(wish.code);
    if (!token) {
      setConfirmDelete(null);
      showNotice(
        "Lampion lama ini tidak memiliki token hapus di perangkat ini. Hubungi pengelola bila perlu diturunkan.",
        "err"
      );
      return;
    }
    setDeletingCode(wish.code);
    try {
      const res = await fetch(`/api/wishes/${wish.code}`, {
        method: "DELETE",
        headers: { "x-delete-token": token },
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 404) {
        removeMineEntry(wish.code);
        if (spotlight?.wish.code === wish.code) setSpotlight(null);
        setConfirmDelete(null);
        showNotice("Lampion ini sudah tidak ada di langit, jadi dihapus dari daftarmu.");
        refreshMine();
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || "Gagal menurunkan lampion. Coba lagi sebentar lagi.");
      }
      removeMineEntry(wish.code);
      if (spotlight?.wish.code === wish.code) setSpotlight(null);
      setConfirmDelete(null);
      showNotice("Lampionmu sudah diturunkan dari langit.");
      refreshMine();
    } catch (e) {
      setConfirmDelete(null);
      showNotice(e.message || "Gagal menghubungi server. Lampionmu belum dihapus.", "err");
    } finally {
      setDeletingCode(null);
    }
  }

  const ctaLabel = sending
    ? "Menyalakan api…"
    : flying
      ? "Sedang terbang…"
      : cooldown > 0
        ? `Tunggu ${cooldown} detik lagi`
        : "Terbangkan lampionku";

  return (
    <main className={`app sheet-mode-${sheetSize} ${panelHidden ? "panel-is-hidden" : ""}`}>
      <div className="scene-stage">
        <LanternScene
          mainWish={mainWish}
          backgroundWishes={backgroundWishes}
          flying={flying}
          mode={tab}
          transition={transition}
          hideHint={!!spotlight || flying}
          hoverWish={hoverWish}
          onHover={setHoverWish}
          onPick={(wish, origin) => showInSky(wish, "other", origin)}
          paused={anyCardOpen}
          skyInsetBottom={SHEET_HEIGHT_FRAC[sheetSize]}
          panelHidden={panelHidden}
        />
        {flying && (
          <div className="stage-pill flying-pill" role="status">Lampionmu sedang terbang ke langit…</div>
        )}
        {spotlight && !flying && (
          <div className="stage-pill spotlight-pill">
            <button
              type="button"
              className="back-btn"
              onClick={closeSpotlight}
              aria-label="Kembali untuk melihat semua lampion"
              title="Kembali lihat semua lampion"
            >
              {ICONS.arrowLeft}
              <span>Kembali</span>
            </button>
            <span className="spotlight-name" title={`${spotlight.wish.name} · ${spotlight.wish.code}`}>
              {spotlight.wish.name} · {spotlight.wish.code}
            </span>
            <button
              type="button"
              className="detail-btn"
              onClick={() => (spotlight.kind === "mine" ? setInvite(spotlight.wish) : setDetail(spotlight.wish))}
            >
              Detail
            </button>
          </div>
        )}
      </div>

      <header className="sky-header">
        <p className="kicker">Langit malam ini</p>
        <p className="caption">End of <s className="world">world</s> year</p>
        <p className="status" aria-live="polite">{skyStatus}</p>
      </header>

      <div className="top-actions">
        <button type="button" className="pill-btn" onClick={() => setOpenInvite(true)}>
          {ICONS.key} <span className="pill-label">Buka undangan</span>
        </button>
        <button
          type="button"
          className={`pill-btn ${panelHidden ? "accent-pill" : ""}`}
          onClick={() => setPanelHidden((v) => !v)}
          aria-pressed={panelHidden}
          title={panelHidden ? "Tampilkan panel" : "Nikmati langit penuh"}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {panelHidden ? (
              <>
                <polyline points="4 14 10 14 10 20" /><polyline points="20 10 14 10 14 4" />
                <line x1="14" x2="21" y1="10" y2="3" /><line x1="3" x2="10" y1="21" y2="14" />
              </>
            ) : (
              <>
                <polyline points="15 3 21 3 21 9" /><polyline points="9 21 3 21 3 15" />
                <line x1="21" x2="14" y1="3" y2="10" /><line x1="3" x2="10" y1="21" y2="14" />
              </>
            )}
          </svg>
          <span className="pill-label">{panelHidden ? "Tampilkan panel" : "Langit penuh"}</span>
        </button>
        <button
          type="button"
          className="pill-btn"
          onClick={() => setAuthorOpen(true)}
          title={`Dibuat oleh ${AUTHOR_NAME}`}
        >
          {ICONS.user} <span className="pill-label">Author</span>
        </button>
        <MusicPlayer />
      </div>

      {!panelHidden && (
      <section className={`panel sheet-${sheetSize}`} aria-label="Panel Lampion Harapan">
        <button
          type="button"
          className="sheet-handle"
          onClick={cycleSheet}
          aria-label={`Ubah tinggi panel (sekarang ${sheetSize === "peek" ? "ringkas" : sheetSize === "expanded" ? "penuh" : "sedang"})`}
        >
          <span className="sheet-grab" aria-hidden="true" />
        </button>
        <nav className="tabs" aria-label="Tab utama">
          {[["terbang", "Terbang"], ["jelajah", "Jelajah"], ["harapanku", "Harapanku"]].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={tab === key ? "active" : ""}
              onClick={() => switchTab(key)}
              aria-pressed={tab === key}
            >
              {TAB_ICONS[key]}{label}
            </button>
          ))}
        </nav>
        <div className="panel-scroll" ref={panelScrollRef}>
          {notice && tab !== "terbang" && (
            <div className={`notice ${noticeKind === "err" ? "err" : ""}`} role="status">
              {notice}
            </div>
          )}

          {tab === "terbang" && (
            <>
              <h1>Tulis harapanmu</h1>
              <p className="desc">
                Tulisanmu muncul langsung di lampion di atas. Pilih warnanya, lalu terbangkan.
              </p>
              <label className="field-label" htmlFor="harapan">Harapan</label>
              <textarea
                id="harapan"
                rows={3}
                value={text}
                maxLength={MAX_TEXT}
                onChange={(e) => setText(e.target.value.slice(0, MAX_TEXT))}
                placeholder="Semoga tahun ini…"
              />
              <div className="field-foot">
                {error && cooldown <= 0 && <span className="field-error" role="alert">{error}</span>}
                <span className={`char-count ${text.length >= MAX_TEXT ? "full" : ""}`} aria-live="polite">
                  {text.length}/{MAX_TEXT}
                </span>
              </div>
              <p className="privacy-note">
                Harapan tampil publik di langit dan dipakai untuk membuat balasan penyemangat AI. Hindari nomor HP atau data pribadi.
              </p>
              <label className="field-label" htmlFor="nama">
                Namamu / Username Thread <span className="optional">(boleh kosong)</span>
              </label>
              <input
                id="nama"
                type="text"
                value={name}
                maxLength={MAX_NAME}
                onChange={(e) => setName(e.target.value.slice(0, MAX_NAME))}
                placeholder="Nama atau @username Thread"
                autoComplete="off"
              />
              <div className="field-foot">
                <span className={`char-count ${name.length >= MAX_NAME ? "full" : ""}`} aria-live="polite">
                  {name.length}/{MAX_NAME}
                </span>
              </div>
              <fieldset>
                <legend className="field-label">Warna lampion</legend>
                <Swatches colors={LANTERN_COLORS} value={lanternColor} onChange={setLanternColor} />
              </fieldset>
              <fieldset>
                <legend className="field-label">Warna tulisan</legend>
                <Swatches colors={TEXT_COLORS} value={textColor} onChange={setTextColor} />
              </fieldset>
              <p className={`contrast-badge ${lowContrast ? "warn" : "ok"}`} role="status">
                {lowContrast
                  ? `Kontras rendah (${contrast.toFixed(1)}:1) · tulisan mungkin sulit dibaca di lampion.`
                  : `Kontras bagus (${contrast.toFixed(1)}:1) · tulisan jelas terbaca.`}
              </p>
              {cooldown > 0 && (
                <div className="rate-box" role="alert">
                  Kamu sudah menerbangkan 3 lampion dalam semenit. Tunggu {cooldown} detik lagi ya.
                </div>
              )}
              <button type="button" className="cta" onClick={terbangkan} disabled={sending || flying || cooldown > 0}>
                {ICONS.flame}{ctaLabel}
              </button>
            </>
          )}

          {tab === "jelajah" && (
            <>
              <h1>Lampion dari langit</h1>
              <p className="desc">
                Cari harapan, saring warna, atau ketuk lampionnya untuk mendekat di langit.
              </p>

              <div className="jelajah-controls">
                <div className="search-wrap">
                  {ICONS.search}
                  <input
                    type="search"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Cari harapan, nama, atau kode…"
                    aria-label="Cari lampion"
                  />
                </div>
                <div className="sort-row">
                  <button
                    type="button"
                    className={`chip-btn ${sortMode === "latest" ? "active" : ""}`}
                    aria-pressed={sortMode === "latest"}
                    onClick={() => setSortMode("latest")}
                  >
                    Terbaru
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${sortMode === "random" ? "active" : ""}`}
                    aria-pressed={sortMode === "random"}
                    onClick={() => {
                      if (sortMode === "random") resetOthers("random");
                      else setSortMode("random");
                    }}
                  >
                    Acak
                  </button>
                  {(searchInput || colorFilter) && (
                    <button
                      type="button"
                      className="chip-btn reset"
                      onClick={() => {
                        setSearchInput("");
                        setSearchQuery("");
                        setColorFilter("");
                      }}
                    >
                      Reset
                    </button>
                  )}
                </div>
                <div className="color-filter-row" role="group" aria-label="Filter warna lampion">
                  <button
                    type="button"
                    className={`color-dot-btn all ${colorFilter === "" ? "selected" : ""}`}
                    aria-label="Semua warna"
                    aria-pressed={colorFilter === ""}
                    onClick={() => setColorFilter("")}
                  >
                    Semua
                  </button>
                  {LANTERN_COLORS.map(([hex, label]) => (
                    <button
                      key={hex}
                      type="button"
                      className={`color-dot-btn ${colorFilter === hex ? "selected" : ""}`}
                      style={{ background: hex }}
                      title={label}
                      aria-label={`Filter warna ${label}`}
                      aria-pressed={colorFilter === hex}
                      onClick={() => setColorFilter(colorFilter === hex ? "" : hex)}
                    />
                  ))}
                </div>
              </div>

              {jelajahList.length === 0 && (loadingOthers || !skyLoaded) && (
                <p className="state-center">Mengumpulkan lampion dari langit…</p>
              )}
              {jelajahList.length === 0 && !loadingOthers && skyLoaded && othersError && (
                <div className="state-center">
                  <p className="state-error">Langitnya belum bisa dimuat. Coba lagi sebentar lagi ya.</p>
                  <button type="button" className="retry-btn" onClick={() => resetOthers()}>Coba lagi</button>
                </div>
              )}
              {jelajahList.length === 0 && !loadingOthers && skyLoaded && !othersError && (
                <div className="empty-state">
                  <span className="mini-lantern big" style={miniLanternStyle("#ffb454")} aria-hidden="true" />
                  <h2>{hasFilter ? "Tidak ada yang cocok" : "Langit masih sepi"}</h2>
                  <p>
                    {hasFilter
                      ? "Coba ubah kata kunci atau pilih semua warna."
                      : "Belum ada lampion orang lain yang melayang. Jadilah lampion pertama yang terbang malam ini."}
                  </p>
                  <button
                    type="button"
                    className="retry-btn"
                    onClick={() => {
                      if (hasFilter) {
                        setSearchInput("");
                        setSearchQuery("");
                        setColorFilter("");
                      } else {
                        switchTab("terbang");
                      }
                    }}
                  >
                    {hasFilter ? "Hapus filter" : "Tulis harapan pertamaku"}
                  </button>
                </div>
              )}
              {jelajahList.length > 0 && (
                <>
                  <div className="feed">
                    {jelajahList.map((w) => (
                      <button
                        key={w.code}
                        type="button"
                        className={`feed-row ${spotlight?.wish.code === w.code ? "active" : ""}`}
                        onClick={() => showInSky(w, "other")}
                        aria-pressed={spotlight?.wish.code === w.code}
                      >
                        <span className="mini-lantern" style={miniLanternStyle(w.lanternColor)} aria-hidden="true" />
                        <span className="feed-main">
                          <span className="feed-text">{w.text}</span>
                          <span className="feed-meta" style={{ display: "block" }}>
                            {w.name || "Seseorang"} · {formatWaktu(w.createdAt, nowTick)}
                            {w.amenCount > 0 ? ` · ${w.amenCount} amin` : ""}
                          </span>
                        </span>
                        <span className="code-chip">{w.code}</span>
                      </button>
                    ))}
                  </div>
                  <div ref={sentinelRef} className="scroll-sentinel" aria-hidden="true" />
                  <button
                    type="button"
                    className="sentinel"
                    onClick={() => (hasMore ? loadMoreOthers() : sortMode === "random" ? resetOthers("random") : null)}
                    disabled={loadingOthers || (!hasMore && sortMode !== "random")}
                  >
                    {loadingOthers
                      ? "Memuat lampion…"
                      : hasMore
                        ? "Gulir atau ketuk untuk memuat lebih banyak"
                        : sortMode === "random"
                          ? "Sudah tampil semua · ketuk untuk acak ulang"
                          : "Sudah sampai lampion paling lama"}
                  </button>
                </>
              )}
            </>
          )}

          {tab === "harapanku" && (
            <>
              <div className="panel-head-row">
                <h1>Wish list harapanku</h1>
                <button type="button" className="chip-btn" onClick={() => setBackupOpen(true)}>
                  Cadangan
                </button>
              </div>
              <p className="desc">
                Lampion yang kamu terbangkan dari perangkat ini. Simpan cadangan bila ingin pindah perangkat.
              </p>
              {loadingMine ? (
                <p className="state-center">Mengingat harapan-harapanmu…</p>
              ) : mine.length === 0 ? (
                <div className="empty-state">
                  <span className="mini-lantern big" style={miniLanternStyle("#ff5d8f")} aria-hidden="true" />
                  <h2>Belum ada harapan</h2>
                  <p>Harapan yang kamu terbangkan dari perangkat ini akan muncul di sini.</p>
                  <button type="button" className="retry-btn" onClick={() => switchTab("terbang")}>Tulis harapan</button>
                </div>
              ) : (
                <ul className="feed feed-list">
                  {mine.map((w) => {
                    const deletable = canDeleteWish(w.createdAt, nowTick);
                    const remainingMin = Math.max(1, Math.ceil(getDeleteWindowRemainingMs(w.createdAt, nowTick) / 60000));
                    return (
                    <li key={w.code} className={`feed-row mine-row ${spotlight?.wish.code === w.code ? "active" : ""}`}>
                      <button
                        type="button"
                        className="feed-row-main"
                        onClick={() => showInSky(w, "mine")}
                        aria-pressed={spotlight?.wish.code === w.code}
                      >
                        <span className="mini-lantern" style={miniLanternStyle(w.lanternColor)} aria-hidden="true" />
                        <span className="feed-main">
                          <span className="feed-text">{w.text}</span>
                          <span className="feed-meta" style={{ display: "block" }}>
                            {formatTanggalPanjang(w.createdAt)} · {w.code}
                            {w.amenCount > 0 ? ` · ${w.amenCount} amin` : ""}
                            {deletable ? ` · hapus dalam ${remainingMin} mnt` : " · terkunci"}
                          </span>
                        </span>
                      </button>
                      {deletable && confirmDelete === w.code ? (
                        <span className="delete-confirm">
                          <button
                            type="button"
                            className="btn-danger"
                            disabled={deletingCode === w.code}
                            onClick={() => hapus(w)}
                          >
                            {deletingCode === w.code ? "…" : "Hapus"}
                          </button>
                          <button
                            type="button"
                            className="btn-cancel"
                            disabled={deletingCode === w.code}
                            onClick={() => setConfirmDelete(null)}
                          >
                            Batal
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="trash-btn"
                          disabled={!deletable}
                          title={
                            deletable
                              ? `Bisa dihapus dalam ${remainingMin} menit`
                              : `Lampion lebih dari ${DELETE_WINDOW_MINUTES} menit tidak bisa dihapus`
                          }
                          aria-label={
                            deletable
                              ? `Hapus lampion ${w.code}`
                              : `Lampion ${w.code} tidak bisa dihapus karena lebih dari ${DELETE_WINDOW_MINUTES} menit`
                          }
                          onClick={() => {
                            if (!deletable) return;
                            setNotice("");
                            setConfirmDelete(w.code);
                          }}
                        >
                          {ICONS.trash}
                        </button>
                      )}
                    </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </div>
      </section>
      )}

      {panelHidden && (
        <button
          type="button"
          className="restore-panel-btn"
          onClick={() => setPanelHidden(false)}
        >
          {ICONS.flame} Tulis atau jelajahi harapan
        </button>
      )}

      {openInvite && (
        <OpenInviteModal
          onClose={() => setOpenInvite(false)}
          onFound={(wish) => {
            setOpenInvite(false);
            setDetail(wish);
          }}
        />
      )}
      {backupOpen && (
        <BackupModal
          onClose={() => setBackupOpen(false)}
          onImported={() => {
            refreshMine();
            resetOthers();
          }}
        />
      )}
      {authorOpen && (
        <AuthorModal onClose={() => setAuthorOpen(false)} />
      )}
      {encouragement && (
        <Modal
          ariaLabel="Balasan dari langit"
          backdropClassName="soft"
          className="encouragement-modal"
          closeOnBackdrop={false}
          onClose={() => setEncouragement(null)}
        >
          <div className="encouragement-icon">{ICONS.sparkles}</div>
          <span className="mini-lantern" style={miniLanternStyle(encouragement.wish.lanternColor)} aria-hidden="true" />
          <p className="encouragement-label">Lampionmu sudah terbang</p>
          <p className="encouragement-quote">“{encouragement.wish.text}”</p>
          {encouragement.message ? (
            <p className="encouragement-text">{encouragement.message}</p>
          ) : (
            <p className="encouragement-text loading">Langit sedang membalas harapanmu…</p>
          )}
          <button
            type="button"
            className="cta"
            onClick={() => {
              setInvite(encouragement.wish);
              setEncouragement(null);
            }}
          >
            Lihat kartu undanganku
          </button>
          <button
            type="button"
            className="ghost"
            onClick={() => {
              setEncouragement(null);
              showNotice("Harapanmu sudah terbang. Sekarang intip lampion orang lain yuk.");
              if (tab !== "jelajah") switchTab("jelajah");
            }}
          >
            Nanti saja, intip lampion lain
          </button>
        </Modal>
      )}
      {invite && (
        <WishCardModal
          wish={invite}
          isMine
          onAmenUpdate={updateWishAmenLocal}
          onClose={() => setInvite(null)}
        />
      )}
      {detail && (
        <WishCardModal
          wish={detail}
          isMine={false}
          onAmenUpdate={updateWishAmenLocal}
          onClose={() => setDetail(null)}
        />
      )}
    </main>
  );
}

function Swatches({ colors, value, onChange }) {
  return (
    <div className="swatches">
      {colors.map(([c, label]) => {
        const selected = value.toLowerCase() === c.toLowerCase();
        const dark = luminance(c) < 0.52;
        return (
          <button
            key={c}
            type="button"
            aria-label={`Warna ${label}`}
            aria-pressed={selected}
            title={label}
            className={`swatch ${selected ? "selected" : ""}`}
            style={{ background: c, color: dark ? "#fff4e0" : "#2e1705" }}
            onClick={() => onChange(c)}
          >
            {selected ? ICONS.check : null}
          </button>
        );
      })}
      <span className="color-free-wrap">
        <label className="color-free" title="Pilih warna bebas" style={{ background: `conic-gradient(#ff5d8f, #ffb454, #ffd27a, #95d5b2, #4cc9f0, #c77dff, #ff5d8f)` }}>
          <span className="color-free-core" style={{ background: value }} />
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Pilih warna bebas" />
        </label>
        <span className="color-free-label">Bebas</span>
      </span>
    </div>
  );
}

function OpenInviteModal({ onClose, onFound }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function buka() {
    const c = code.trim().toUpperCase();
    if (c.length !== 6) {
      setErr("Kode undangan terdiri dari enam karakter ya.");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const res = await fetch(`/api/wishes/${c}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.wish) throw new Error(data.error || "Lampion dengan kode itu tidak ditemukan.");
      onFound(data.wish);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal ariaLabel="Buka undangan" onClose={onClose}>
      <button type="button" className="modal-close" onClick={onClose} aria-label="Tutup">{ICONS.x}</button>
      <form
        className="modal-pad"
        onSubmit={(e) => {
          e.preventDefault();
          buka();
        }}
      >
        <h2>Buka undangan</h2>
        <p className="desc">Masukkan kode enam karakter dari kartu lampion temanmu.</p>
        <label className="field-label" htmlFor="kode-undangan">Kode undangan</label>
        <input
          id="kode-undangan"
          className="code-input"
          type="text"
          value={code}
          maxLength={6}
          autoFocus
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="ABC123"
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
        />
        {err && <p className="error" role="alert">{err}</p>}
        <button type="submit" className="cta" disabled={busy}>
          {ICONS.sparkles}{busy ? "Membuka langit…" : "Lihat lampionnya"}
        </button>
      </form>
    </Modal>
  );
}

function BackupModal({ onClose, onImported }) {
  const [importText, setImportText] = useState("");
  const [status, setStatus] = useState("");
  const [statusErr, setStatusErr] = useState(false);

  async function salinCadangan() {
    try {
      await navigator.clipboard.writeText(exportMineBackup());
      setStatusErr(false);
      setStatus("Cadangan berhasil disalin. Simpan di catatan pribadimu ya.");
    } catch {
      setStatusErr(true);
      setStatus("Gagal menyalin otomatis. Gunakan tombol unduh file cadangan.");
    }
  }

  function unduhCadangan() {
    const blob = new Blob([exportMineBackup()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cadangan-lampion-harapan.json";
    a.click();
    URL.revokeObjectURL(url);
    setStatusErr(false);
    setStatus("File cadangan sudah diunduh.");
  }

  function pulihkan() {
    const result = importMineBackup(importText);
    if (!result.ok) {
      setStatusErr(true);
      setStatus(result.error);
      return;
    }
    setStatusErr(false);
    setStatus(`Berhasil memulihkan ${result.added} lampion baru (total ${result.total}).`);
    setImportText("");
    onImported?.();
  }

  return (
    <Modal ariaLabel="Cadangan Harapanku" onClose={onClose}>
      <button type="button" className="modal-close" onClick={onClose} aria-label="Tutup">{ICONS.x}</button>
      <div className="modal-pad">
        <h2>Cadangan Harapanku</h2>
        <p className="desc">
          Cadangan berisi kode dan token hapus lampionmu agar bisa dipulihkan di perangkat lain. Jangan dibagikan ke orang lain.
        </p>
        <div className="wish-card-actions">
          <button type="button" className="ghost" onClick={salinCadangan}>{ICONS.copy}Salin JSON</button>
          <button type="button" className="ghost" onClick={unduhCadangan}>{ICONS.download}Unduh file</button>
        </div>
        <label className="field-label" htmlFor="import-backup">Pulihkan dari cadangan</label>
        <textarea
          id="import-backup"
          rows={4}
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
          placeholder='Tempel isi JSON cadangan di sini…'
        />
        <button type="button" className="cta" onClick={pulihkan} disabled={!importText.trim()}>
          Pulihkan daftar
        </button>
        {status && (
          <p className={statusErr ? "error" : "invite-feedback"} role="status">
            {status}
          </p>
        )}
      </div>
    </Modal>
  );
}

const CARD_STARS = Array.from({ length: 15 }, (_, i) => {
  const x = (i * 61.8 + 7) % 100;
  const y = (i * 37.3 + 5) % 55;
  return { left: `${x}%`, top: `${y}%`, opacity: 0.35 + ((i * 29) % 60) / 100 };
});

function WishCardModal({ wish, isMine, onAmenUpdate, onClose }) {
  const link = typeof window !== "undefined" ? `${window.location.origin}/lampion/${wish.code}` : "";
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [amened, setAmened] = useState(false);
  const [amenBusy, setAmenBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0].id);
  const [reportBusy, setReportBusy] = useState(false);
  const [reportDone, setReportDone] = useState(false);
  const [privateReply, setPrivateReply] = useState(null);
  const [privateStatus, setPrivateStatus] = useState("idle"); // "idle" | "loading" | "empty" | "ready" | "generating"
  const [hasOwnerToken, setHasOwnerToken] = useState(false);
  const codeTimerRef = useRef(null);
  const linkTimerRef = useRef(null);
  const captionTimerRef = useRef(null);

  useEffect(() => {
    setAmened(loadAmenedCodes().has(String(wish.code).toUpperCase()));
    return () => {
      if (codeTimerRef.current) clearTimeout(codeTimerRef.current);
      if (linkTimerRef.current) clearTimeout(linkTimerRef.current);
      if (captionTimerRef.current) clearTimeout(captionTimerRef.current);
    };
  }, [wish.code]);

  useEffect(() => {
    if (!isMine) {
      setPrivateReply(null);
      setPrivateStatus("idle");
      setHasOwnerToken(false);
      return;
    }
    const token = getMineToken(wish.code);
    if (!token) {
      setPrivateReply(null);
      setPrivateStatus("idle");
      setHasOwnerToken(false);
      return;
    }
    let cancelled = false;
    setHasOwnerToken(true);
    setPrivateStatus("loading");
    fetch("/api/encouragement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: wish.code, deleteToken: token, cacheOnly: true }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled) return;
        if (d?.message) {
          setPrivateReply(d.message);
          setPrivateStatus("ready");
        } else {
          setPrivateReply(null);
          setPrivateStatus("empty");
        }
      })
      .catch(() => {
        if (!cancelled) setPrivateStatus("empty");
      });
    return () => {
      cancelled = true;
    };
  }, [isMine, wish.code]);

  async function mintaBalasanPribadi() {
    const token = getMineToken(wish.code);
    if (!token || privateStatus === "generating") return;
    setPrivateStatus("generating");
    try {
      const res = await fetch("/api/encouragement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: wish.code, deleteToken: token }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.message) {
        setPrivateReply(data.message);
        setPrivateStatus("ready");
      } else {
        setPrivateStatus("empty");
        setFeedback(data?.error || "Belum berhasil mengambil balasan dari langit.");
      }
    } catch {
      setPrivateStatus("empty");
      setFeedback("Belum berhasil mengambil balasan dari langit.");
    }
  }

  async function salinKode() {
    try {
      await navigator.clipboard.writeText(wish.code);
      setCopiedCode(true);
      setFeedback("");
      if (codeTimerRef.current) clearTimeout(codeTimerRef.current);
      codeTimerRef.current = setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setFeedback("Gagal menyalin otomatis — salin manual dari kotak kode di atas ya.");
    }
  }

  async function salinLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      setFeedback("Link undangan tersalin.");
      if (linkTimerRef.current) clearTimeout(linkTimerRef.current);
      linkTimerRef.current = setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setFeedback("Gagal menyalin link otomatis.");
    }
  }

  async function salinCaption() {
    try {
      await navigator.clipboard.writeText(formatShareCaption(wish, link));
      setCopiedCaption(true);
      setFeedback("Caption tersalin.");
      if (captionTimerRef.current) clearTimeout(captionTimerRef.current);
      captionTimerRef.current = setTimeout(() => setCopiedCaption(false), 2000);
    } catch {
      setFeedback("Gagal menyalin caption otomatis.");
    }
  }

  async function bagikan() {
    const shareText = formatShareCaption(wish);
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: `Lampion dari ${wish.name}`, text: shareText, url: link });
        return;
      } catch (e) {
        if (e?.name === "AbortError") return;
      }
    }
    salinLink();
  }

  function unduhKartu() {
    const canvas = drawCard(document.createElement("canvas"), wish, link);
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
      setAmened(true);
      markAmened(wish.code);
      onAmenUpdate?.(wish.code, data.amenCount ?? (wish.amenCount || 0) + 1);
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
          : "Terima kasih, laporanmu sudah dicatat."
      );
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setReportBusy(false);
    }
  }

  const encodedShare = encodeURIComponent(formatShareCaption(wish, link));

  return (
    <Modal ariaLabel="Kartu undangan lampion" className="wish-card" onClose={onClose}>
      <div className="wish-card-top">
        <div className="wish-card-stars" aria-hidden="true">
          {CARD_STARS.map((s, i) => <i key={i} style={s} />)}
        </div>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Tutup">{ICONS.x}</button>
        <LanternScene lanterns={[wish]} variant="card" />
        <p className="wish-card-from">dari {wish.name || "Seseorang"} · {formatTanggalPanjang(wish.createdAt)}</p>
      </div>
      <div className="wish-card-bottom">
        <div className="code-box">
          <p className="code-label">Kode undangan</p>
          <p className="code-value">{wish.code}</p>
        </div>

        {isMine && hasOwnerToken && (privateStatus === "ready" || privateStatus === "empty" || privateStatus === "generating") && (
          <div className="private-encouragement">
            <p className="private-encouragement-label">
              {ICONS.sparkles}Balasan dari langit · Hanya untukmu
            </p>
            {privateStatus === "ready" && privateReply ? (
              <p className="private-encouragement-text">{privateReply}</p>
            ) : (
              <button
                type="button"
                className="ghost private-encouragement-btn"
                onClick={mintaBalasanPribadi}
                disabled={privateStatus === "generating"}
              >
                {privateStatus === "generating" ? "Langit sedang membalas…" : "Minta balasan dari langit"}
              </button>
            )}
          </div>
        )}
        <p className="desc">
          Bagikan kode atau link ini ke temanmu supaya mereka bisa melihat tulisan harapanmu melayang di langit yang sama.
        </p>

        {!isMine ? (
          <button
            type="button"
            className={`ghost amen-btn wide ${amened ? "amened" : ""}`}
            onClick={aminkan}
            disabled={amened || amenBusy}
          >
            {ICONS.heart}{amened ? "Diaminkan" : "Aminkan harapan"} ({wish.amenCount || 0})
          </button>
        ) : wish.amenCount > 0 ? (
          <p className="amen-summary">{wish.amenCount} orang mengaminkan harapan ini.</p>
        ) : null}

        <div className="wish-card-actions">
          <button type="button" className="cta span-full" onClick={unduhKartu}>{ICONS.download}Unduh kartu</button>
          <button type="button" className="ghost" onClick={salinKode}>
            {copiedCode ? ICONS.check : ICONS.copy}{copiedCode ? "Tersalin" : "Salin kode"}
          </button>
          <button type="button" className="ghost" onClick={salinLink}>
            {copiedLink ? ICONS.check : ICONS.link}{copiedLink ? "Link tersalin" : "Salin link"}
          </button>
          <button type="button" className="ghost" onClick={salinCaption}>
            {copiedCaption ? ICONS.check : ICONS.copy}{copiedCaption ? "Caption tersalin" : "Salin caption"}
          </button>
          <button type="button" className="ghost" onClick={bagikan}>
            {ICONS.share}Bagikan
          </button>
        </div>

        <div className="share-links">
          <a href={`https://wa.me/?text=${encodedShare}`} target="_blank" rel="noreferrer">WhatsApp</a>
          <span aria-hidden="true">·</span>
          <a href={`https://www.threads.net/intent/post?text=${encodedShare}`} target="_blank" rel="noreferrer">Threads</a>
          {!isMine && !reportDone && (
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
            <label htmlFor="modal-report-reason" className="sr-only">Alasan laporan</label>
            <select
              id="modal-report-reason"
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
            >
              {REPORT_REASONS.map((r) => (
                <option key={r.id} value={r.id}>{r.label}</option>
              ))}
            </select>
            <button type="submit" className="btn-danger" disabled={reportBusy}>
              {reportBusy ? "…" : "Kirim"}
            </button>
            <button type="button" className="btn-cancel" onClick={() => setReportOpen(false)}>
              Batal
            </button>
          </form>
        )}

        {feedback && <p className="invite-feedback" role="status">{feedback}</p>}
        <button type="button" className="back-to-sky" onClick={onClose}>Kembali ke langit</button>
      </div>
    </Modal>
  );
}

function AuthorModal({ onClose }) {
  return (
    <Modal ariaLabel={`Tentang pembuat ${SITE_NAME}`} className="author-modal" onClose={onClose}>
      <button type="button" className="modal-close" onClick={onClose} aria-label="Tutup">{ICONS.x}</button>
      <div className="modal-pad author-body">
        <span className="author-avatar" aria-hidden="true">{ICONS.user}</span>
        <h2>Tentang {SITE_NAME}</h2>
        <p className="author-credit">Dibuat oleh <strong>{AUTHOR_NAME}</strong></p>
        <p className="desc">
          Ruang kecil di langit malam untuk menitipkan doa, harapan, dan dukungan hangat satu sama lain.
        </p>
        <a className="cta author-cta" href={AUTHOR_URL} target="_blank" rel="noreferrer">
          Profil GitHub {AUTHOR_NAME}
        </a>
      </div>
    </Modal>
  );
}
