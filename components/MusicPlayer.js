"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Musik latar YouTube rpeFUTOEG4s: autoplay + loop, tombol Musik On/Off.
// Jika jaringan memblokir YouTube atau player tidak merespons setelah interaksi,
// tampilkan status jujur beserta tautan langsung ke YouTube.
const VIDEO_ID = "rpeFUTOEG4s";
const EMBED_SRC =
  `https://www.youtube.com/embed/${VIDEO_ID}` +
  `?autoplay=1&mute=1&loop=1&playlist=${VIDEO_ID}&controls=0&playsinline=1&enablejsapi=1&rel=0`;

export default function MusicPlayer() {
  const iframeRef = useRef(null);
  const timerRef = useRef(null);
  const [enabled, setEnabled] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const enabledRef = useRef(true);
  const playingRef = useRef(false);
  const readyRef = useRef(false);
  enabledRef.current = enabled;
  playingRef.current = playing;

  useEffect(() => {
    try {
      if (localStorage.getItem("lampion-harapan-music") === "off") setEnabled(false);
    } catch {}
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const command = useCallback((func, args = []) => {
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: "command", func, args }),
      "https://www.youtube.com"
    );
  }, []);

  const play = useCallback(() => {
    command("unMute");
    command("setVolume", [50]);
    command("playVideo");
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      if (enabledRef.current && !playingRef.current && !readyRef.current) {
        setUnavailable(true);
      }
    }, 8000);
  }, [command]);

  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== "https://www.youtube.com") return;
      try {
        const data = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
        if (data?.event === "onReady" || data?.event === "infoDelivery" || data?.event === "onStateChange") {
          readyRef.current = true;
          setUnavailable(false);
        }
        const state = data?.info?.playerState ?? data?.info;
        if (data?.event === "onStateChange" || typeof state === "number") {
          if (state === 1) {
            setPlaying(true);
            setUnavailable(false);
          } else if (state === 2 || state === 0) {
            setPlaying(false);
          }
        }
      } catch {}
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    const onInteraction = () => {
      if (enabledRef.current && !playingRef.current) play();
    };
    window.addEventListener("pointerdown", onInteraction);
    window.addEventListener("touchstart", onInteraction, { passive: true });
    window.addEventListener("keydown", onInteraction);
    return () => {
      window.removeEventListener("pointerdown", onInteraction);
      window.removeEventListener("touchstart", onInteraction);
      window.removeEventListener("keydown", onInteraction);
    };
  }, [play]);

  function toggle() {
    try {
      localStorage.setItem("lampion-harapan-music", enabled ? "off" : "on");
    } catch {}
    if (enabled) {
      if (timerRef.current) clearTimeout(timerRef.current);
      command("pauseVideo");
      command("mute");
      setEnabled(false);
      setPlaying(false);
    } else {
      setEnabled(true);
      setUnavailable(false);
      play();
    }
  }

  const label = !enabled
    ? "Musik Off"
    : playing
      ? "Musik On"
      : unavailable
        ? "Musik tidak tersedia"
        : "Mulai musik";

  return (
    <>
      <iframe
        ref={iframeRef}
        className="music-frame"
        src={EMBED_SRC}
        title="Musik latar Lampion Harapan"
        allow="autoplay; encrypted-media"
        aria-hidden="true"
        tabIndex={-1}
        onError={() => setUnavailable(true)}
        onLoad={() => {
          iframeRef.current?.contentWindow?.postMessage(
            JSON.stringify({ event: "listening", id: "lampion-music" }),
            "https://www.youtube.com"
          );
          if (enabledRef.current) command("playVideo");
        }}
      />
      <button
        type="button"
        className={`pill-btn music ${enabled && !unavailable ? "amber" : "off"}`}
        onClick={toggle}
        aria-pressed={enabled}
        aria-label={enabled ? "Matikan musik latar" : "Nyalakan musik latar"}
        title={unavailable ? "YouTube tidak bisa dimuat di jaringan ini" : label}
      >
        <span className={`music-icon ${playing && enabled ? "playing" : ""}`} aria-hidden="true" style={{ display: "inline-flex" }}>
          {enabled && !unavailable ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 5 6 9H2v6h4l5 4V5Z" /><line x1="22" x2="16" y1="9" y2="15" /><line x1="16" x2="22" y1="9" y2="15" />
            </svg>
          )}
        </span>{" "}
        {label}
      </button>
      <a className="music-credit" href={`https://www.youtube.com/watch?v=${VIDEO_ID}`} target="_blank" rel="noreferrer">
        {unavailable ? "Buka musik di YouTube" : "Musik dari YouTube"}
      </a>
    </>
  );
}
