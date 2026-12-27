"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { layoutWishText } from "@/lib/wish-text";
import { createEarthHorizon } from "@/lib/earth";
import { createFireworksSystem } from "@/lib/fireworks";
import LanternFallback2D from "@/components/LanternFallback2D";

// Langit malam Three.js dengan kompatibilitas lintas perangkat:
// - Deteksi WebGL & tier performa otomatis (desktop / mobile / low-power / software GPU).
// - Pemulihan webglcontextlost & webglcontextrestored + fallback 2D interaktif.
// - Jeda otomatis saat tab browser tersembunyi atau modal kartu terbuka (hemat GPU/baterai).
// - Framing dinamis mengikuti area langit terlihat (mobile bottom-sheet, landscape, desktop, fullscreen).

const CARD_BG_COLORS = ["#ffb454", "#ff7a59", "#ff5d8f", "#c77dff", "#4cc9f0", "#2ec4b6", "#95d5b2", "#fff1d6"];
const LAYERS = [
  { scale: 0.34, z: -2.2, detail: "full", dim: 1 },
  { scale: 0.23, z: -3.6, detail: "mid", dim: 0.82 },
  { scale: 0.16, z: -5.2, detail: "far", dim: 0.62 },
];
const BROWSE_SLOTS = [
  [-0.82, 0.72], [-0.42, 0.95], [0, 0.78], [0.42, 0.95], [0.82, 0.72],
  [-0.62, 0.18], [-0.2, 0.32], [0.22, 0.18], [0.62, 0.32], [0, -0.28],
];

function detectWebGLAvailable() {
  if (typeof window === "undefined") return true;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    return Boolean(gl);
  } catch {
    return false;
  }
}

function detectQualityTier(gl, reducedMotion, isCard) {
  let isSoftware = false;
  try {
    const ext = gl?.getExtension?.("WEBGL_debug_renderer_info");
    if (ext) {
      const name = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || "");
      isSoftware = /swiftshader|llvmpipe|software|mesa offscreen/i.test(name);
    }
  } catch {}
  const w = typeof window !== "undefined" ? window.innerWidth : 1200;
  const mem = typeof navigator !== "undefined" ? navigator.deviceMemory || 4 : 4;
  const cores = typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 4 : 4;
  const isMobile = w < 768;
  const isLow = isSoftware || mem <= 2 || cores <= 2;

  if (isCard) {
    return {
      isLow,
      maxDpr: isLow ? 1.25 : 1.5,
      mainTex: isLow ? 512 : 768,
      bgTex: 256,
      starCount: isLow ? 120 : 180,
      emberCount: 0,
      maxFireworks: 0,
      antialias: !isSoftware,
      maxAnisotropy: 2,
    };
  }
  if (isLow || reducedMotion) {
    return {
      isLow: true,
      maxDpr: isSoftware ? 1 : 1.25,
      mainTex: 768,
      bgTex: 384,
      starCount: 360,
      emberCount: reducedMotion ? 40 : 75,
      maxFireworks: reducedMotion ? 0 : 1,
      antialias: !isSoftware,
      maxAnisotropy: 2,
    };
  }
  if (isMobile) {
    return {
      isLow: false,
      maxDpr: 1.5,
      mainTex: 768,
      bgTex: 384,
      starCount: 520,
      emberCount: 90,
      maxFireworks: 2,
      antialias: true,
      maxAnisotropy: 4,
    };
  }
  return {
    isLow: false,
    maxDpr: 2,
    mainTex: 1024,
    bgTex: 512,
    starCount: 750,
    emberCount: 130,
    maxFireworks: 2,
    antialias: true,
    maxAnisotropy: 4,
  };
}

function seededRand(seed) {
  let h = 2166136261;
  const s = String(seed);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    h ^= h >>> 13;
    return ((h >>> 0) % 100000) / 100000;
  };
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOutCubic = (p) => 1 - Math.pow(1 - p, 3);
const easeInCubic = (p) => p * p * p;
const lerp = (a, b, p) => a + (b - a) * p;

function isFestiveNow() {
  const d = new Date();
  return d.getMonth() === 0 && d.getDate() === 1 && d.getHours() === 0;
}
function luminance(hex) {
  const n = parseInt(String(hex).replace("#", ""), 16);
  if (Number.isNaN(n)) return 0.5;
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
}
function shade(hex, f) {
  const n = parseInt(String(hex).replace("#", ""), 16);
  if (Number.isNaN(n)) return hex;
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}

function paperTexture(text, lanternColor, textColor, size = 1024, maxAnisotropy = 4) {
  const S = size;
  const k = S / 1024;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, shade(lanternColor, 0.62));
  grad.addColorStop(0.32, shade(lanternColor, 1.0));
  grad.addColorStop(0.55, shade(lanternColor, 1.14));
  grad.addColorStop(0.78, shade(lanternColor, 0.95));
  grad.addColorStop(1, shade(lanternColor, 0.55));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  for (const cx of [S / 4, (3 * S) / 4]) {
    const fire = ctx.createRadialGradient(cx, S * 0.64, 20 * k, cx, S * 0.64, S * 0.42);
    fire.addColorStop(0, "rgba(255,214,140,0.55)");
    fire.addColorStop(1, "rgba(255,214,140,0)");
    ctx.fillStyle = fire;
    ctx.fillRect(0, 0, S, S);
  }

  for (let i = 0; i <= 16; i++) {
    const x = (i / 16) * S;
    ctx.strokeStyle = "rgba(90,45,0,0.28)";
    ctx.lineWidth = Math.max(1.5, 5 * k);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, S);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.20)";
    ctx.lineWidth = Math.max(1, 2 * k);
    ctx.beginPath();
    ctx.moveTo(x + 5 * k, 0);
    ctx.lineTo(x + 5 * k, S);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(80,40,0,0.35)";
  ctx.fillRect(0, 0, S, 46 * k);
  ctx.fillRect(0, S - 46 * k, S, 46 * k);

  const shownText = text && text.trim() ? text : "Tulis harapanmu…";
  const isPlaceholder = !(text && text.trim());
  const { fontSize, lines: shown } = layoutWishText(shownText, {
    maxWidth: 400 * k,
    maxFontSize: 96 * k,
    minFontSize: 20 * k,
    maxLines: 7,
    measure: (t, fs) => {
      ctx.font = `${fs}px Marcellus, Georgia, serif`;
      return ctx.measureText(t).width;
    },
  });
  const lineH = fontSize * 1.22;
  const blockH = shown.length * lineH;
  const cy = S / 2;
  const darkText = luminance(textColor) < 0.55;

  for (const [cx, flip] of [[S / 4, 1], [(3 * S) / 4, -1]]) {
    ctx.save();
    ctx.translate(cx, 0);
    ctx.scale(flip, 1);
    ctx.translate(-cx, 0);

    const haloPaper = ctx.createRadialGradient(cx, cy, 10 * k, cx, cy, Math.max(300 * k, blockH * 0.85));
    haloPaper.addColorStop(0, darkText ? "rgba(255,248,225,0.62)" : "rgba(10,8,30,0.45)");
    haloPaper.addColorStop(1, "rgba(255,248,225,0)");
    ctx.fillStyle = haloPaper;
    ctx.fillRect(0, 0, S, S);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${fontSize}px Marcellus, Georgia, serif`;
    ctx.lineJoin = "round";
    ctx.strokeStyle = darkText ? "rgba(255,250,232,0.95)" : "rgba(8,6,26,0.92)";
    ctx.lineWidth = Math.max(6 * k, fontSize * 0.18);
    ctx.shadowColor = darkText ? "rgba(255,240,200,0.9)" : "rgba(0,0,0,0.85)";
    ctx.shadowBlur = 18 * k;
    ctx.globalAlpha = isPlaceholder ? 0.75 : 1;
    shown.forEach((l, i) => {
      const y = cy + (i - (shown.length - 1) / 2) * lineH;
      ctx.strokeText(l, cx, y);
      ctx.strokeText(l, cx, y);
    });
    ctx.shadowBlur = 0;
    ctx.fillStyle = textColor;
    shown.forEach((l, i) => {
      ctx.fillText(l, cx, cy + (i - (shown.length - 1) / 2) * lineH);
    });
    ctx.globalAlpha = 1;

    ctx.fillStyle = darkText ? "rgba(91,42,18,0.75)" : "rgba(255,244,224,0.85)";
    for (const dy of [-blockH / 2 - 34 * k, blockH / 2 + 34 * k]) {
      for (const dx of [-26 * k, 0, 26 * k]) {
        ctx.beginPath();
        ctx.arc(cx + dx, cy + dy, (dx === 0 ? 5 : 3.5) * k, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(255,205,120,0.85)");
  g.addColorStop(0.35, "rgba(255,180,90,0.32)");
  g.addColorStop(1, "rgba(255,180,90,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

const shared = {};
function geos() {
  if (shared.body) return shared;
  const profile = [
    [0.52, -1.08], [0.66, -0.98], [0.79, -0.78], [0.87, -0.5], [0.9, -0.22],
    [0.9, 0.22], [0.87, 0.5], [0.79, 0.78], [0.66, 0.98], [0.52, 1.08],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  shared.body = new THREE.LatheGeometry(profile, 44, -Math.PI / 2, Math.PI * 2);
  shared.ring = new THREE.TorusGeometry(0.52, 0.035, 10, 36);
  shared.flame = new THREE.SphereGeometry(0.16, 14, 10);
  shared.string = new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6);
  shared.label = new THREE.BoxGeometry(0.22, 0.44, 0.025);
  shared.labelIn = new THREE.BoxGeometry(0.14, 0.35, 0.03);
  shared.cross = new THREE.CylinderGeometry(0.02, 0.02, 1.0, 6);
  shared.hoverRing = new THREE.TorusGeometry(1.08, 0.03, 10, 44);
  shared.pulseRing = new THREE.TorusGeometry(1.08, 0.022, 10, 44);
  shared.bamboo = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.8 });
  shared.red = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.55, emissive: 0x4a0f08, emissiveIntensity: 0.5 });
  shared.gold = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.4, emissive: 0x6b4a10, emissiveIntensity: 0.55 });
  shared.stringMat = new THREE.MeshBasicMaterial({ color: 0x8a6a45 });
  return shared;
}

function disposeObject(obj, sharedSet = new Set(Object.values(shared)), protectedMaps = new Set()) {
  obj.traverse((child) => {
    if (child.geometry && !sharedSet.has(child.geometry)) {
      child.geometry.dispose?.();
    }
    if (child.material && !sharedSet.has(child.material)) {
      for (const mapKey of ["map", "emissiveMap", "bumpMap", "roughnessMap"]) {
        const m = child.material[mapKey];
        if (m && m !== glowTex && !protectedMaps.has(m)) {
          m.dispose?.();
        }
      }
      child.material.dispose?.();
    }
  });
}

function makeLantern(wish, scale, isMain, detail = "full", dim = 1, quality = { mainTex: 1024, bgTex: 512, maxAnisotropy: 4 }) {
  const g = geos();
  const group = new THREE.Group();
  const texSize = isMain ? quality.mainTex : quality.bgTex;
  const maxAniso = quality.maxAnisotropy || 4;
  const tex = paperTexture(wish.text, wish.lanternColor, wish.textColor, texSize, maxAniso);
  const bodyMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: (isMain ? 0.34 : 0.42) * dim,
    roughness: 0.55,
    transparent: dim < 1,
    opacity: dim < 1 ? 0.55 + dim * 0.45 : 1,
  });
  const body = new THREE.Mesh(g.body, bodyMat);
  group.add(body);

  const ringTop = new THREE.Mesh(g.ring, g.bamboo);
  ringTop.rotation.x = Math.PI / 2;
  ringTop.position.y = 1.08;
  const ringBottom = new THREE.Mesh(g.ring, g.bamboo);
  ringBottom.rotation.x = Math.PI / 2;
  ringBottom.position.y = -1.08;
  group.add(ringTop, ringBottom);

  if (detail === "full") {
    const cross1 = new THREE.Mesh(g.cross, g.bamboo);
    cross1.rotation.z = Math.PI / 2;
    cross1.position.y = -1.08;
    const cross2 = new THREE.Mesh(g.cross, g.bamboo);
    cross2.rotation.set(Math.PI / 2, 0, 0);
    cross2.position.y = -1.08;
    group.add(cross1, cross2);
  }

  let flameMesh = null;
  if (detail !== "far") {
    flameMesh = new THREE.Mesh(
      g.flame,
      new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95 })
    );
    flameMesh.scale.set(0.75, 1.6, 0.75);
    flameMesh.position.y = -0.9;
    group.add(flameMesh);
  }

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(),
      transparent: true,
      opacity: (isMain ? 0.34 : 0.3) * dim,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: new THREE.Color(wish.lanternColor),
    })
  );
  glow.scale.setScalar(3.3);
  group.add(glow);

  let pivot = null;
  if (detail === "full") {
    pivot = new THREE.Group();
    pivot.position.y = -1.08;
    const string = new THREE.Mesh(g.string, g.stringMat);
    string.position.y = -0.25;
    const label = new THREE.Mesh(g.label, g.red);
    label.position.y = -0.72;
    const labelIn = new THREE.Mesh(g.labelIn, g.gold);
    labelIn.position.y = -0.72;
    pivot.add(string, label, labelIn);
    group.add(pivot);
  }

  let light = null;
  if (isMain) {
    light = new THREE.PointLight(0xffb454, 5, 10);
    light.position.y = -0.5;
    group.add(light);
  }

  const hoverRing = new THREE.Mesh(
    g.hoverRing,
    new THREE.MeshBasicMaterial({ color: 0xfff3d6, transparent: true, opacity: 0, depthWrite: false })
  );
  hoverRing.rotation.x = 1.15;
  const pulseRing = new THREE.Mesh(
    g.pulseRing,
    new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, depthWrite: false })
  );
  pulseRing.rotation.x = 1.15;
  group.add(hoverRing, pulseRing);

  group.scale.setScalar(scale);
  group.userData = {
    flameMesh,
    glow,
    pivot,
    light,
    isMain,
    texSize,
    maxAniso,
    baseScale: scale,
    wish: { ...wish },
    body,
    bodyMat,
    glowBase: (isMain ? 0.34 : 0.3) * dim,
    emissiveBase: bodyMat.emissiveIntensity,
    hoverT: 0,
    hoverRing,
    pulseRing,
  };
  return group;
}

function updateLanternVisual(group, wish) {
  const u = group.userData;
  const oldMap = u.bodyMat.map;
  const nextTex = paperTexture(wish.text, wish.lanternColor, wish.textColor, u.texSize || 1024, u.maxAniso || 4);
  u.bodyMat.map = nextTex;
  u.bodyMat.emissiveMap = nextTex;
  u.bodyMat.needsUpdate = true;
  if (oldMap && oldMap !== glowTex) oldMap.dispose?.();
  u.glow.material.color.set(wish.lanternColor);
  u.wish = { ...wish };
}

export default function LanternScene({
  lanterns = [],
  mainWish,
  backgroundWishes,
  flying = false,
  variant = "hero",
  mode = "terbang",
  transition,
  onPick,
  onHover,
  hoverWish,
  hideHint = false,
  paused = false,
  skyInsetBottom = 0.56,
  panelHidden = false,
}) {
  const mountRef = useRef(null);
  const engineRef = useRef(null);
  const stateRef = useRef({ flying: false, flyStart: 0, paused: false, skyInsetBottom: 0.56, panelHidden: false });
  const dragRef = useRef({ rotY: 0, target: 0, dragging: false, lastX: 0, velocity: 0 });
  const onPickRef = useRef(onPick);
  const onHoverRef = useRef(onHover);
  const browseRef = useRef(false);
  const transRef = useRef(null);
  const transitionClockRef = useRef({ key: null, start: 0 });
  const mainTimerRef = useRef(null);
  const [hint, setHint] = useState(true);
  const [fallbackReason, setFallbackReason] = useState("");
  const [tooltip, setTooltip] = useState(null);
  const [fontTick, setFontTick] = useState(0);

  const main = mainWish !== undefined ? mainWish : lanterns[0] || null;
  const background = backgroundWishes !== undefined ? backgroundWishes : lanterns.slice(1);
  const browse = mode === "jelajah" && !main;
  const trans = transition || {
    key: `default-${variant}`,
    type: variant === "card" ? "none" : "enter",
    departing: null,
    origin: null,
  };

  stateRef.current.flying = flying;
  stateRef.current.paused = paused;
  stateRef.current.skyInsetBottom = skyInsetBottom;
  stateRef.current.panelHidden = panelHidden;
  onPickRef.current = onPick;
  onHoverRef.current = onHover;
  browseRef.current = browse;
  transRef.current = trans;

  useEffect(() => {
    setHint(true);
    setTooltip(null);
  }, [mode, main?.code]);

  useEffect(() => {
    let alive = true;
    document.fonts?.load("60px Marcellus").then(() => {
      if (alive) setFontTick((v) => v + 1);
    }).catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // Recalculate layout saat panelHidden / skyInsetBottom berubah.
  useEffect(() => {
    engineRef.current?.recomputeLayout?.();
  }, [skyInsetBottom, panelHidden, browse]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    if (!detectWebGLAvailable()) {
      setFallbackReason("Mode 2D aktif (perangkat tidak mendukung WebGL).");
      return;
    }

    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const drift = reducedMotion ? 0.35 : 1;

    // Cek tier GPU dari konteks awal sebelum mengatur parameter renderer.
    let probeQuality = detectQualityTier(null, reducedMotion, variant === "card");
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: probeQuality.antialias,
        alpha: true,
        powerPreference: variant === "card" ? "low-power" : "default",
      });
    } catch {
      setFallbackReason("Mode 2D aktif (grafis 3D tidak dapat diinisialisasi).");
      return;
    }

    const gl = renderer.getContext();
    const quality = detectQualityTier(gl, reducedMotion, variant === "card");
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.maxDpr));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.domElement.style.touchAction = "none";
    renderer.domElement.style.cursor = "default";
    mount.appendChild(renderer.domElement);
    setFallbackReason("");

    const layout = {
      mainX: 0, mainY: 0.35, mainScale: 1.08,
      camZ: 7.6, browseCx: 0, browseCy: 0.4, spread: 7,
      targetMainX: 0, targetMainY: 0.35, targetMainScale: 1.08,
      panelPxRight: 0,
    };

    const computeLayout = (snap = false) => {
      const w = mount.clientWidth || 1;
      const h = mount.clientHeight || 1;
      const aspect = w / h;
      const hidden = stateRef.current.panelHidden;
      const isLandscapeCompact = h <= 540 && w >= 560;
      const useSidePanel = (w >= 768 || isLandscapeCompact) && !hidden;

      if (variant === "card") {
        Object.assign(layout, {
          camZ: 8.6,
          targetMainX: 0,
          targetMainY: 0.2,
          targetMainScale: 1.02,
          browseCx: 0,
          browseCy: 0.35,
          spread: 5,
          panelPxRight: 0,
        });
      } else {
        const panelW = useSidePanel ? Math.min(440, Math.max(320, w * 0.32)) + 24 : 0;
        const camZ = useSidePanel
          ? aspect <= 1.3 ? 8.6 : 7.6
          : aspect < 0.72 ? 9.8 : aspect < 1.0 ? 8.8 : 7.6;
        const halfH = Math.tan((46 * Math.PI) / 360) * camZ;
        const halfW = halfH * aspect;

        let targetMainX = 0;
        let targetMainY = 0.25;
        let targetMainScale = 1.06;
        let browseCx = 0;
        let browseCy = 0.35;
        let spread = Math.max(3.0, halfW * 2 - 1.6);

        if (useSidePanel) {
          const usableW = Math.max(240, w - panelW);
          const stageCxPx = usableW / 2;
          targetMainX = ((stageCxPx / w) * 2 - 1) * halfW;
          targetMainY = isLandscapeCompact ? 0.15 : 0.25;
          targetMainScale = isLandscapeCompact ? 0.86 : aspect <= 1.3 ? 0.96 : 1.08;
          const stageWorldW = halfW * 2 * (usableW / w);
          browseCx = targetMainX;
          browseCy = isLandscapeCompact ? 0.25 : 0.45;
          spread = Math.max(3.0, stageWorldW - 1.5);
        } else if (!hidden) {
          // Mobile portrait: pusatkan lampion tepat di area langit di atas bottom sheet.
          const inset = Math.max(0.18, Math.min(0.84, stateRef.current.skyInsetBottom || 0.56));
          const visibleFrac = 1 - inset;
          const skyMidPx = (h * visibleFrac) / 2;
          const ndcY = 1 - (skyMidPx / h) * 2;
          targetMainY = ndcY * halfH * 0.92;
          targetMainScale = Math.max(0.56, Math.min(0.92, visibleFrac * 1.95));
          browseCy = ndcY * halfH * 0.96;
          spread = Math.max(2.5, halfW * 2 - 1.2);
        } else {
          // Mode layar penuh (panel disembunyikan)
          targetMainX = 0;
          targetMainY = 0.2;
          targetMainScale = aspect < 0.85 ? 0.98 : 1.14;
          browseCx = 0;
          browseCy = 0.25;
          spread = Math.max(3.0, halfW * 2 - 1.4);
        }

        Object.assign(layout, {
          camZ,
          targetMainX,
          targetMainY,
          targetMainScale,
          browseCx,
          browseCy,
          spread,
          panelPxRight: panelW,
        });
      }

      if (snap) {
        layout.mainX = layout.targetMainX;
        layout.mainY = layout.targetMainY;
        layout.mainScale = layout.targetMainScale;
      }
    };
    computeLayout(true);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x0b1026, 14, 34);
    const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 100);
    camera.position.set(0, 0, layout.camZ);

    scene.add(new THREE.AmbientLight(0x8899ff, 0.65));
    const moonLight = new THREE.DirectionalLight(0xdfe8ff, 1.1);
    moonLight.position.set(4, 6, 4);
    scene.add(moonLight);

    const starCount = quality.starCount;
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(starCount * 3);
    const starRand = seededRand("bintang");
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (starRand() - 0.5) * 42;
      starPos[i * 3 + 1] = (starRand() - 0.3) * 26;
      starPos[i * 3 + 2] = -8 - starRand() * 14;
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xeaf0ff, size: 0.06, transparent: true, opacity: 0.85 });
    scene.add(new THREE.Points(starGeo, starMat));

    let embers = null;
    let emberGeo = null;
    const emberCount = quality.emberCount;
    let earthHorizon = null;
    const crackerStrings = [];
    if (variant === "hero") {
      const aspect0 = (mount.clientWidth || 1) / (mount.clientHeight || 1);
      const dist = layout.camZ + 9;
      const halfW9 = Math.tan((46 * Math.PI) / 360) * dist * aspect0;
      const halfH9 = Math.tan((46 * Math.PI) / 360) * dist;
      const moon = new THREE.Mesh(new THREE.CircleGeometry(0.8, 40), new THREE.MeshBasicMaterial({ color: 0xf7ead1 }));
      moon.position.set(-halfW9 * 0.62, halfH9 * 0.55, -9);
      const moonGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture(),
          transparent: true,
          opacity: 0.45,
          color: 0xf7ead1,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      moonGlow.scale.setScalar(4.2);
      moonGlow.position.copy(moon.position);
      scene.add(moonGlow, moon);
      earthHorizon = createEarthHorizon({ isLow: quality.isLow });
      scene.add(earthHorizon);

      if (emberCount > 0) {
        const emberPos = new Float32Array(emberCount * 3);
        const emberRand = seededRand("bara-api");
        for (let i = 0; i < emberCount; i++) {
          emberPos[i * 3] = layout.mainX + (emberRand() - 0.5) * 6.5;
          emberPos[i * 3 + 1] = layout.mainY - 2.6 + emberRand() * 6;
          emberPos[i * 3 + 2] = -0.6 - emberRand() * 4;
        }
        emberGeo = new THREE.BufferGeometry();
        emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPos, 3));
        embers = new THREE.Points(
          emberGeo,
          new THREE.PointsMaterial({
            color: 0xffc98a,
            size: 0.05,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        scene.add(embers);
      }
    }

    if (!quality.isLow) {
      const aspect0 = (mount.clientWidth || 1) / (mount.clientHeight || 1);
      const halfWEdge = Math.tan((46 * Math.PI) / 360) * (layout.camZ + 3) * aspect0;
      const edgeLeft = variant === "card" ? 2.7 : halfWEdge - 0.25;
      const panelLeftNdc = mount.clientWidth >= 768 && !stateRef.current.panelHidden
        ? ((mount.clientWidth - 454) / mount.clientWidth) * 2 - 1
        : 1;
      const edgeRight = variant === "card" ? 2.7 : Math.min(halfWEdge - 0.25, panelLeftNdc * halfWEdge - 0.3);
      const topY = variant === "card" ? 3.4 : 4.7;
      const redMat = new THREE.MeshBasicMaterial({ color: 0xc0392b });
      const goldMat = new THREE.MeshBasicMaterial({ color: 0xd9a441 });
      for (const side of [-1, 1]) {
        [7, 9, 11].forEach((pops, si) => {
          const grp = new THREE.Group();
          grp.position.set(side * ((side < 0 ? edgeLeft : edgeRight) - si * 0.42), topY - si * 0.18, -3 - si * 0.4);
          const len = 0.25 + pops * 0.22;
          const lineGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, -len, 0),
          ]);
          grp.add(
            new THREE.Line(
              lineGeo,
              new THREE.LineBasicMaterial({ color: 0x8a6a45, transparent: true, opacity: 0.7 })
            )
          );
          for (let i = 0; i < pops; i++) {
            const pop = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.2, 8), redMat);
            pop.position.set((i % 2 ? 1 : -1) * 0.09, -0.22 - i * 0.22, 0);
            pop.rotation.z = (i % 2 ? 1 : -1) * 0.5;
            grp.add(pop);
            const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.045, 8), goldMat);
            cap.position.copy(pop.position);
            cap.position.y += 0.1;
            cap.rotation.copy(pop.rotation);
            grp.add(cap);
          }
          grp.userData.len = len;
          scene.add(grp);
          crackerStrings.push(grp);
        });
      }
    }

    const cardDecorLanterns = [];
    if (variant === "card") {
      const rand = seededRand("kartu-latar");
      const decorCount = quality.isLow ? 6 : 11;
      for (let i = 0; i < decorCount; i++) {
        const side = i % 2 ? 1 : -1;
        const color = CARD_BG_COLORS[i % CARD_BG_COLORS.length];
        const lantern = makeLantern({ text: "", lanternColor: color, textColor: "#5b2a12" }, 0.15 + rand() * 0.09, false, "mid", 0.85, quality);
        lantern.userData.role = "background";
        lantern.userData.baseX = side * (1.85 + rand() * 1.1);
        lantern.userData.baseY = -1.9 + rand() * 4.1;
        lantern.userData.phase = rand() * Math.PI * 2;
        lantern.userData.spin = (rand() - 0.5) * 0.25;
        lantern.userData.enterStart = 0;
        lantern.position.set(lantern.userData.baseX, lantern.userData.baseY, -2.6 - rand() * 1.6);
        scene.add(lantern);
        cardDecorLanterns.push(lantern);
      }
    }

    const bgMap = new Map();
    const exitingList = [];
    let bgInitialized = false;
    let lastBgWishes = [];

    const DUR = reducedMotion
      ? { enter: 700, exit: 550, approach: 800, fly: 2400, bgEnter: 1600 }
      : { enter: 1550, exit: 1150, approach: 1700, fly: 4600, bgEnter: 3200 };

    const positionBgLantern = (lantern, wish, i, isBrowse) => {
      const rand = seededRand(wish.code || `bg-${i}-${wish.lanternColor}`);
      const layer = LAYERS[i % 3];
      const w = mount.clientWidth || 1;
      const h = mount.clientHeight || 1;
      const useSide = (w >= 768 || (h <= 540 && w >= 560)) && !stateRef.current.panelHidden;
      const gridH = useSide || stateRef.current.panelHidden ? 4.4 : Math.max(1.3, (1 - (stateRef.current.skyInsetBottom || 0.56)) * 4.1);
      let x, y, z, scale;
      if (isBrowse && i < 10) {
        const [fx, fy] = BROWSE_SLOTS[i];
        x = layout.browseCx + fx * (layout.spread / 2) + (rand() - 0.5) * 0.24;
        y = layout.browseCy + fy * (gridH / 2) + (rand() - 0.5) * 0.2;
        z = -2.2;
        scale = useSide || stateRef.current.panelHidden ? 0.34 : 0.27;
      } else {
        x = layout.browseCx + (rand() - 0.5) * (layout.spread + 2.4);
        y = layout.browseCy + (rand() - 0.5) * (useSide || stateRef.current.panelHidden ? 5.2 : gridH + 0.8);
        z = layer.z;
        scale = layer.scale;
        if (!isBrowse && Math.abs(x - layout.targetMainX) < 1.7 && Math.abs(y - layout.targetMainY) < 1.6) {
          x += x >= layout.targetMainX ? 2.0 : -2.0;
        }
      }
      lantern.userData.targetX = x;
      lantern.userData.targetY = y;
      lantern.userData.targetZ = z;
      lantern.userData.baseScale = scale;
      if (lantern.userData.baseX === undefined) {
        lantern.userData.baseX = x;
        lantern.userData.baseY = y;
        lantern.position.set(x, y, z);
      }
    };

    const syncBackground = (wishes, isBrowse, forceRetexture = false) => {
      if (variant === "card") return;
      const list = wishes || [];
      lastBgWishes = list;
      const nextCodes = new Set(list.map((w) => w.code).filter(Boolean));
      const now = performance.now();

      for (const [code, lantern] of bgMap.entries()) {
        if (!nextCodes.has(code)) {
          bgMap.delete(code);
          lantern.userData.role = "bg-exit";
          lantern.userData.exitStart = now;
          lantern.userData.baseX = lantern.position.x;
          lantern.userData.baseY = lantern.position.y;
          exitingList.push(lantern);
        }
      }

      list.forEach((wish, i) => {
        if (!wish.code) return;
        let lantern = bgMap.get(wish.code);
        if (!lantern) {
          const rand = seededRand(wish.code);
          const layer = LAYERS[i % 3];
          const detail = quality.isLow ? "mid" : isBrowse && i < 10 ? "full" : layer.detail;
          const dim = isBrowse && i < 10 ? 1 : layer.dim;
          lantern = makeLantern(wish, layer.scale, false, detail, dim, quality);
          lantern.userData.role = "background";
          lantern.userData.phase = rand() * Math.PI * 2;
          lantern.userData.spin = (rand() - 0.5) * 0.25;
          lantern.userData.enterStart = bgInitialized ? now : 0;
          positionBgLantern(lantern, wish, i, isBrowse);
          scene.add(lantern);
          bgMap.set(wish.code, lantern);
        } else {
          if (forceRetexture) updateLanternVisual(lantern, wish);
          positionBgLantern(lantern, wish, i, isBrowse);
        }
      });

      bgInitialized = true;
    };

    const engine = {
      scene,
      camera,
      renderer,
      layout,
      mainLantern: null,
      mainCode: null,
      mainVisualKey: "",
      departingLantern: null,
      bgMap,
      exitingList,
      cardDecorLanterns,
      syncBackground,
      recomputeLayout() {
        computeLayout(false);
        lastBgWishes.forEach((w, i) => {
          const l = bgMap.get(w.code);
          if (l) positionBgLantern(l, w, i, browseRef.current);
        });
      },
      syncMain(wish, forceRetexture = false) {
        if (!wish) {
          if (this.mainLantern) {
            scene.remove(this.mainLantern);
            disposeObject(this.mainLantern);
            this.mainLantern = null;
            this.mainCode = null;
            this.mainVisualKey = "";
          }
          el.style.cursor = "default";
          return;
        }
        const nextCode = wish.code || "__draft__";
        const visualKey = `${wish.text}|${wish.lanternColor}|${wish.textColor}`;
        if (this.mainLantern && this.mainCode === nextCode) {
          if (forceRetexture || visualKey !== this.mainVisualKey) {
            updateLanternVisual(this.mainLantern, wish);
            this.mainVisualKey = visualKey;
          }
          return;
        }
        if (this.mainLantern) {
          scene.remove(this.mainLantern);
          disposeObject(this.mainLantern);
        }
        const lantern = makeLantern(wish, layout.mainScale, true, "full", 1, quality);
        lantern.position.set(layout.mainX, layout.mainY, 0);
        lantern.userData.role = "main";
        lantern.userData.baseX = layout.mainX;
        lantern.userData.baseY = layout.mainY;
        lantern.userData.phase = 0.6;
        scene.add(lantern);
        this.mainLantern = lantern;
        this.mainCode = nextCode;
        this.mainVisualKey = visualKey;
        dragRef.current.rotY = 0;
        dragRef.current.target = 0;
        dragRef.current.velocity = 0;
        el.style.cursor = "grab";
      },
      syncDeparting(departWish) {
        if (this.departingLantern) {
          scene.remove(this.departingLantern);
          disposeObject(this.departingLantern);
          this.departingLantern = null;
        }
        if (!departWish) return;
        const lantern = makeLantern(departWish, layout.mainScale, true, "full", 1, quality);
        lantern.position.set(layout.mainX, layout.mainY, 0);
        lantern.userData.role = "departing";
        lantern.userData.baseX = layout.mainX;
        lantern.userData.baseY = layout.mainY;
        lantern.userData.phase = 1.4;
        scene.add(lantern);
        this.departingLantern = lantern;
      },
    };
    engineRef.current = engine;

    let clockTime = 0;
    let wasFlying = false;
    const fireworks = createFireworksSystem({
      scene,
      glowTexture,
      quality,
      reducedMotion,
      layout,
      crackerStrings,
      isFestiveNow,
    });
    if (variant === "hero") {
      fireworks.seedHeroOpening();
    }

    const el = renderer.domElement;
    const drag = dragRef.current;
    let hovered = null;
    let downInfo = null;
    let contextLost = false;
    let raf = 0;

    const pickAt = (e) => {
      if (!browseRef.current || !bgMap.size) return null;
      const rect = el.getBoundingClientRect();
      let best = null;
      let bestDist = 64;
      const v = new THREE.Vector3();
      for (const lantern of bgMap.values()) {
        v.copy(lantern.position).project(camera);
        const sx = rect.left + ((v.x + 1) / 2) * rect.width;
        const sy = rect.top + ((1 - v.y) / 2) * rect.height;
        const d = Math.hypot(e.clientX - sx, e.clientY - sy);
        if (d < bestDist) {
          bestDist = d;
          best = lantern;
        }
      }
      return best;
    };
    const setHovered = (group, e) => {
      if (group !== hovered) {
        hovered = group;
        onHoverRef.current?.(group ? group.userData.wish : null);
      }
      el.style.cursor = group ? "pointer" : engine.mainLantern ? "grab" : "default";
      if (group && e) {
        const rect = mount.getBoundingClientRect();
        setTooltip({
          x: Math.max(110, Math.min(rect.width - 110, e.clientX - rect.left)),
          y: e.clientY - rect.top,
        });
      } else if (!group) {
        setTooltip(null);
      }
    };

    const onDown = (e) => {
      downInfo = { x: e.clientX, y: e.clientY, at: performance.now() };
      if (!engine.mainLantern || stateRef.current.flying) return;
      drag.dragging = true;
      drag.lastX = e.clientX;
      drag.velocity = 0;
      el.setPointerCapture?.(e.pointerId);
      el.style.cursor = "grabbing";
      setHint(false);
    };
    const onMove = (e) => {
      if (drag.dragging) {
        const dx = e.clientX - drag.lastX;
        drag.lastX = e.clientX;
        const d = dx * 0.014;
        drag.rotY += d;
        drag.velocity = d;
        return;
      }
      if (!browseRef.current || e.pointerType !== "mouse") return;
      setHovered(pickAt(e), e);
    };
    const onUp = (e) => {
      if (drag.dragging) {
        drag.dragging = false;
        el.style.cursor = engine.mainLantern ? "grab" : "default";
        const projected = drag.rotY + drag.velocity * 6;
        drag.target = Math.round(projected / Math.PI) * Math.PI;
      }
      if (browseRef.current && downInfo && performance.now() - downInfo.at < 600) {
        const moved = Math.hypot(e.clientX - downInfo.x, e.clientY - downInfo.y);
        if (moved < 10) {
          const group = pickAt(e);
          if (group) {
            setHovered(null);
            setHint(false);
            onPickRef.current?.(group.userData.wish, {
              x: group.position.x,
              y: group.position.y,
            });
          }
        }
      }
      downInfo = null;
    };
    const onLeave = () => setHovered(null);

    const onContextLost = (e) => {
      e.preventDefault();
      contextLost = true;
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      setFallbackReason("Mode 2D aktif sementara (konteks WebGL terhenti).");
    };
    const onContextRestored = () => {
      contextLost = false;
      setFallbackReason("");
      lastNow = performance.now();
      if (!raf) animate();
    };

    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("webglcontextlost", onContextLost, false);
    el.addEventListener("webglcontextrestored", onContextRestored, false);

    const resize = () => {
      const w = mount.clientWidth || 1;
      const h = mount.clientHeight || 1;
      computeLayout(false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.maxDpr));
      renderer.setSize(w, h);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(mount);

    let lastNow = performance.now();
    const onVisibility = () => {
      if (!document.hidden) lastNow = performance.now();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const animate = () => {
      if (contextLost) return;
      raf = requestAnimationFrame(animate);
      if (document.hidden || stateRef.current.paused) {
        lastNow = performance.now();
        return;
      }
      const now = performance.now();
      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;
      clockTime += dt;
      const t = clockTime;

      // Lerp posisi layout halus saat panel lipat/sembunyi atau resize.
      const layoutLerp = 1 - Math.exp(-dt * 6);
      layout.mainX = lerp(layout.mainX, layout.targetMainX, layoutLerp);
      layout.mainY = lerp(layout.mainY, layout.targetMainY, layoutLerp);
      layout.mainScale = lerp(layout.mainScale, layout.targetMainScale, layoutLerp);
      camera.position.z = lerp(camera.position.z, layout.camZ, layoutLerp);

      const curTrans = transRef.current || { type: "none" };
      const transStart = transitionClockRef.current.start;
      const progress = (delayMs, durationMs) => clamp01((now - transStart - delayMs) / durationMs);

      if (stateRef.current.flying && !wasFlying) fireworks.celebrate(6);
      if (!stateRef.current.flying && wasFlying) fireworks.celebrate(4);
      wasFlying = stateRef.current.flying;

      fireworks.update(t, dt);
      starMat.opacity = 0.72 + Math.sin(t * 0.8 * drift) * 0.22;

      if (earthHorizon?.userData) {
        earthHorizon.userData.earthMesh.rotation.y += dt * 0.0045 * drift;
        earthHorizon.userData.cloudMesh.rotation.y += dt * 0.0095 * drift;
      }

      if (embers && emberGeo) {
        const ep = emberGeo.attributes.position.array;
        for (let i = 0; i < emberCount; i++) {
          ep[i * 3 + 1] += dt * drift * (0.22 + (i % 5) * 0.05);
          ep[i * 3] += Math.sin(t * 0.8 + i) * dt * drift * 0.12;
          if (ep[i * 3 + 1] > layout.mainY + 3.6) ep[i * 3 + 1] = layout.mainY - 2.6;
        }
        emberGeo.attributes.position.needsUpdate = true;
      }
      crackerStrings.forEach((grp, i) => {
        grp.rotation.z = Math.sin(t * 0.9 * drift + i * 2.1) * 0.07;
      });

      if (!drag.dragging && Math.abs(drag.target - drag.rotY) > 0.0005) {
        drag.rotY += (drag.target - drag.rotY) * (1 - Math.exp(-dt * 7));
      }

      const animateBgItem = (lantern) => {
        const u = lantern.userData;
        const bob = Math.sin(t * 0.7 * drift + u.phase) * 0.14 * drift;
        const flick = 0.85 + Math.sin(t * 9 + u.phase) * 0.12 + Math.sin(t * 23 + u.phase * 2) * 0.06;
        if (u.flameMesh) u.flameMesh.scale.set(0.75 * flick, 1.6 * (2 - flick) * 0.72 + 0.45, 0.75 * flick);
        if (u.pivot) {
          u.pivot.rotation.z = Math.sin(t * 1.15 * drift + u.phase) * 0.22;
          u.pivot.rotation.x = Math.cos(t * 0.9 * drift + u.phase) * 0.10;
        }
        const smoothPos = 1 - Math.exp(-dt * 3.8);
        if (u.targetX !== undefined) {
          u.baseX = lerp(u.baseX, u.targetX, smoothPos);
          u.baseY = lerp(u.baseY, u.targetY, smoothPos);
          lantern.position.z = lerp(lantern.position.z, u.targetZ, smoothPos);
        }
        const enterP = u.enterStart ? clamp01((now - u.enterStart) / DUR.bgEnter) : 1;
        const ee = easeOutCubic(enterP);
        const target = lantern === hovered ? 1 : 0;
        u.hoverT += (target - u.hoverT) * (1 - Math.exp(-dt * 9));
        const sway = 1 - u.hoverT;
        const dimOthers = hovered && lantern !== hovered ? 0.55 : 1;
        lantern.position.y = lerp(u.baseY - 6.5, u.baseY + bob * sway, ee);
        lantern.position.x =
          u.baseX +
          Math.sin(t * 0.22 * drift + u.phase) * 0.3 * sway * drift +
          Math.sin(enterP * 4.2 + u.phase) * 0.25 * (1 - enterP);
        lantern.rotation.y += (u.spin * dt * drift + Math.sin(t * 0.3 + u.phase) * 0.0012) * sway;
        if (u.hoverT > 0.02) {
          const nearest = Math.round(lantern.rotation.y / Math.PI) * Math.PI;
          lantern.rotation.y += (nearest - lantern.rotation.y) * u.hoverT * (1 - Math.exp(-dt * 6));
        }
        lantern.rotation.z = Math.sin(t * 0.45 * drift + u.phase) * 0.05 * sway;
        lantern.scale.setScalar(u.baseScale * (0.7 + 0.3 * ee) * (1 + u.hoverT * 0.4));
        u.glow.material.opacity = (u.glowBase * flick + 0.05) * (1 + u.hoverT * 1.1) * dimOthers;
        u.bodyMat.emissiveIntensity = u.emissiveBase * (1 + u.hoverT * 0.9) * (dimOthers < 1 ? 0.6 : 1);
        u.hoverRing.material.opacity = u.hoverT * 0.9;
        u.hoverRing.rotation.z = t * 0.6;
        const pulseP = (t % 1.4) / 1.4;
        u.pulseRing.scale.setScalar(1 + pulseP * 0.55);
        u.pulseRing.material.opacity = u.hoverT * (1 - pulseP) * 0.75;
      };

      for (const lantern of bgMap.values()) animateBgItem(lantern);
      for (const lantern of cardDecorLanterns) animateBgItem(lantern);

      for (let i = exitingList.length - 1; i >= 0; i--) {
        const lantern = exitingList[i];
        const u = lantern.userData;
        const p = clamp01((now - u.exitStart) / 1600);
        if (p >= 1) {
          scene.remove(lantern);
          disposeObject(lantern);
          exitingList.splice(i, 1);
          continue;
        }
        const e = easeInCubic(p);
        lantern.position.y = u.baseY + e * 6.5;
        lantern.position.x = u.baseX + Math.sin(p * 3 + u.phase) * 0.4;
        lantern.scale.setScalar(u.baseScale * (1 - e * 0.4));
        u.glow.material.opacity = u.glowBase * (1 - p);
        u.bodyMat.transparent = true;
        u.bodyMat.opacity = 1 - p;
      }

      if (engine.departingLantern) {
        const lantern = engine.departingLantern;
        const u = lantern.userData;
        const p = progress(0, DUR.exit);
        if (p >= 1) {
          scene.remove(lantern);
          disposeObject(lantern);
          engine.departingLantern = null;
        } else {
          const e = easeInCubic(p);
          const flick = 0.85 + Math.sin(t * 9 + u.phase) * 0.12;
          lantern.position.y = layout.mainY + e * 7.6;
          lantern.position.x = layout.mainX + Math.sin(p * 3.2) * 0.55;
          lantern.scale.setScalar(layout.mainScale * (1 - e * 0.65));
          lantern.rotation.y = p * Math.PI * 1.6;
          lantern.rotation.z = Math.sin(t * 0.5 + u.phase) * 0.03;
          u.glow.material.opacity = u.glowBase * flick * (1 - p) + 0.02;
        }
      }

      if (engine.mainLantern) {
        const lantern = engine.mainLantern;
        const u = lantern.userData;
        const bob = Math.sin(t * 0.7 * drift + u.phase) * 0.14 * drift;
        const flick = 0.85 + Math.sin(t * 9 + u.phase) * 0.12 + Math.sin(t * 23 + u.phase * 2) * 0.06;
        if (u.flameMesh) u.flameMesh.scale.set(0.75 * flick, 1.6 * (2 - flick) * 0.72 + 0.45, 0.75 * flick);
        if (u.pivot) {
          u.pivot.rotation.z = Math.sin(t * 1.15 * drift + u.phase) * 0.22;
          u.pivot.rotation.x = Math.cos(t * 0.9 * drift + u.phase) * 0.10;
        }
        if (u.light) u.light.intensity = 4.6 * flick + 0.8;

        let enterP = 1;
        if (curTrans.type === "enter") enterP = progress(0, DUR.enter);
        else if (curTrans.type === "depart-enter") enterP = progress(600, DUR.enter);
        else if (curTrans.type === "spotlight") enterP = progress(0, DUR.approach);
        const ee = easeOutCubic(enterP);

        if (stateRef.current.flying) {
          if (!stateRef.current.flyStart) stateRef.current.flyStart = t;
          const p = Math.min(((t - stateRef.current.flyStart) * 1000) / DUR.fly, 1);
          const e = Math.pow(p, 1.6);
          lantern.position.y = layout.mainY + e * 10.5;
          lantern.position.x = layout.mainX + p * 1.4 + Math.sin(p * 5) * 0.35;
          lantern.scale.setScalar(layout.mainScale * (1 - p * 0.8));
          lantern.rotation.y = drag.rotY + p * Math.PI * 2;
          lantern.rotation.z = Math.sin(p * 6) * 0.08;
          u.glow.material.opacity = u.glowBase * flick + 0.05;
        } else {
          stateRef.current.flyStart = 0;
          if (enterP < 1 && curTrans.type === "spotlight" && curTrans.origin) {
            lantern.position.x = lerp(curTrans.origin.x, layout.mainX, ee);
            lantern.position.y = lerp(curTrans.origin.y, layout.mainY, ee) + bob * ee;
            lantern.position.z = lerp(-2.2, 0, ee);
            lantern.scale.setScalar(lerp(0.34, layout.mainScale, ee));
            lantern.rotation.y = drag.rotY + (1 - ee) * Math.PI;
          } else if (enterP < 1) {
            lantern.position.x = layout.mainX + Math.sin(enterP * 4.2) * 0.22 * (1 - enterP);
            lantern.position.y = lerp(-4.3, layout.mainY, ee) + bob * ee;
            lantern.position.z = 0;
            lantern.scale.setScalar(lerp(layout.mainScale * 0.82, layout.mainScale, ee));
            lantern.rotation.y = drag.rotY + (1 - ee) * Math.PI;
          } else {
            lantern.position.x = layout.mainX + Math.sin(t * 0.22 * drift + u.phase) * 0.04;
            lantern.position.y = layout.mainY + bob;
            lantern.position.z = 0;
            lantern.scale.setScalar(layout.mainScale);
            const settled = Math.abs(drag.target - drag.rotY) < 0.02 && !drag.dragging;
            lantern.rotation.y = drag.rotY + (settled ? Math.sin(t * 0.4 * drift) * 0.05 : 0);
          }
          lantern.rotation.z = Math.sin(t * 0.5 * drift + u.phase) * 0.02;
          u.glow.material.opacity = u.glowBase * flick + 0.05;
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      if (mainTimerRef.current) clearTimeout(mainTimerRef.current);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("webglcontextlost", onContextLost);
      el.removeEventListener("webglcontextrestored", onContextRestored);
      onHoverRef.current?.(null);
      engineRef.current = null;
      const protectedMaps = new Set();
      if (earthHorizon?.userData?.sharedTextures) {
        for (const tex of Object.values(earthHorizon.userData.sharedTextures)) {
          if (tex) protectedMaps.add(tex);
        }
      }
      if (fireworks?.sharedTextures) {
        for (const tex of fireworks.sharedTextures) {
          if (tex) protectedMaps.add(tex);
        }
      }
      fireworks.dispose();
      disposeObject(scene, new Set(Object.values(shared)), protectedMaps);
      renderer.dispose();
      if (el.parentNode === mount) mount.removeChild(el);
    };
  }, [variant]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (transitionClockRef.current.key !== trans.key) {
      transitionClockRef.current = { key: trans.key, start: performance.now() };
      if (trans.departing && (trans.type === "depart" || trans.type === "depart-enter")) {
        engine.syncDeparting(trans.departing);
      } else {
        engine.syncDeparting(null);
      }
    }
  }, [trans.key, trans.type, trans.departing]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (mainTimerRef.current) clearTimeout(mainTimerRef.current);
    const isDraftTyping = main && !main.code && engine.mainLantern && engine.mainCode === "__draft__";
    if (isDraftTyping) {
      mainTimerRef.current = setTimeout(() => engineRef.current?.syncMain(main), 70);
      return () => clearTimeout(mainTimerRef.current);
    }
    engine.syncMain(main);
  }, [main?.code, main?.text, main?.lanternColor, main?.textColor, variant]);

  const bgSignature = background.map((w) => `${w.code}:${w.lanternColor}:${w.textColor}`).join("|");
  useEffect(() => {
    engineRef.current?.syncBackground(background, browse);
  }, [bgSignature, browse, variant]);

  useEffect(() => {
    if (fontTick === 0) return;
    const engine = engineRef.current;
    if (!engine) return;
    if (main) engine.syncMain(main, true);
    engine.syncBackground(background, browse, true);
  }, [fontTick]);

  const coarse = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
  const hoverQuote = hoverWish
    ? `“${hoverWish.text.length > 42 ? `${hoverWish.text.slice(0, 42)}…` : hoverWish.text}” — klik untuk melihat lampionnya`
    : null;

  return (
    <div className={`scene-wrap scene-${variant} ${panelHidden ? "sky-full" : ""}`}>
      <div
        ref={mountRef}
        className="scene"
        role="img"
        style={{ opacity: fallbackReason ? 0 : 1 }}
        aria-label={
          browse
            ? "Langit lampion orang lain, ketuk satu lampion untuk melihatnya"
            : "Lampion harapan 3D, geser untuk memutar"
        }
      />
      {fallbackReason && (
        <LanternFallback2D
          mainWish={main}
          flying={flying}
          variant={variant}
          browse={browse}
          reason={fallbackReason}
        />
      )}
      {tooltip && !fallbackReason && (
        <div className="scene-tooltip" style={{ left: tooltip.x, top: tooltip.y }} aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 9a5 5 0 1 1 6.5 4.6L20 18" /><path d="m13 13 7 7" /><path d="M14 4h.01" /><path d="M5.3 7.3 4 6" /><path d="M20.7 7.3 22 6" />
          </svg>
          Klik untuk melihat harapan
        </div>
      )}
      {hint && !flying && !hideHint && !fallbackReason && variant === "card" && (
        <div className="scene-hint-card" aria-hidden="true">Geser lampionnya untuk memutar 360°</div>
      )}
      {hint && !flying && !hideHint && !fallbackReason && variant !== "card" && browse && (
        <div className={`stage-pill jelajah-hint ${hoverQuote ? "hovering" : ""}`} aria-hidden="true">
          {hoverQuote || (coarse
            ? "Ketuk lampion lain untuk melihat harapannya"
            : "Arahkan kursor ke lampion lain, lalu klik untuk melihatnya")}
        </div>
      )}
      {hint && !flying && !hideHint && !fallbackReason && variant !== "card" && !browse && main && (
        <div className="stage-pill" aria-hidden="true">Geser lampionnya untuk memutar 360°</div>
      )}
    </div>
  );
}
