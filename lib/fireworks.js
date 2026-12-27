import * as THREE from "three";

// Sistem kembang api realistis berbasis Three.js (tanpa aset gambar eksternal):
// - Kepala bintang bulat lembut (radial glow sprite), bukan kotak piksel keras.
// - Ekor cahaya melengkung berbasis riwayat posisi (LineSegments additive) yang mengikuti gravitasi & hambatan udara.
// - Pendinginan warna fisik: putih panas saat meledak -> warna kimia jenuh -> bara hangat saat meredup.
// - 6 tipe cangkang nyata: chrysanthemum, peony dual-tone, willow/brocade emas, ring Saturn, crossette (pecah sekunder), strobe asinkron.
// - Kilatan inti 2 tahap (white-hot flare + glow atmosferik) dan kepulan asap tipis yang tersinari warna ledakan.
// - Roket balistik yang melambat menuju puncak (apex) sambil menaburkan percikan ekor yang jatuh mengikuti gravitasi.

export const FIREWORK_PALETTE = [
  "#ffd166", "#ff2e88", "#ff5d5d", "#00e5ff", "#4cc9f0", "#7c4dff",
  "#c77dff", "#00e676", "#2ec4b6", "#ffea00", "#ff6d00", "#fff3d6",
];

const COMPLEMENT_PAIRS = [
  ["#ff3b6b", "#ffd166"],
  ["#00e5ff", "#c77dff"],
  ["#ffd166", "#4cc9f0"],
  ["#00e676", "#ffea00"],
  ["#ff6d00", "#fff3d6"],
  ["#7c4dff", "#ff5d8f"],
  ["#ff2e88", "#00e5ff"],
];

const sharedTex = {
  spark: null,
  smoke: null,
  flare: null,
};

function getSparkTexture() {
  if (sharedTex.spark) return sharedTex.spark;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.18, "rgba(255,250,235,0.95)");
  g.addColorStop(0.42, "rgba(255,235,200,0.42)");
  g.addColorStop(0.75, "rgba(255,200,140,0.08)");
  g.addColorStop(1, "rgba(255,180,100,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  sharedTex.spark = new THREE.CanvasTexture(c);
  sharedTex.spark.needsUpdate = true;
  return sharedTex.spark;
}

function getFlareTexture() {
  if (sharedTex.flare) return sharedTex.flare;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.12, "rgba(255,252,240,0.92)");
  g.addColorStop(0.32, "rgba(255,230,190,0.34)");
  g.addColorStop(0.65, "rgba(255,210,160,0.07)");
  g.addColorStop(1, "rgba(255,200,150,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  // Sedikit kilau difraksi 4 arah seperti lensa kamera malam.
  ctx.save();
  ctx.translate(64, 64);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    const ray = ctx.createLinearGradient(0, 0, 62, 0);
    ray.addColorStop(0, "rgba(255,255,255,0.65)");
    ray.addColorStop(0.35, "rgba(255,245,220,0.18)");
    ray.addColorStop(1, "rgba(255,240,210,0)");
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(0, -2.5);
    ctx.lineTo(62, 0);
    ctx.lineTo(0, 2.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  sharedTex.flare = new THREE.CanvasTexture(c);
  sharedTex.flare.needsUpdate = true;
  return sharedTex.flare;
}

function getSmokeTexture() {
  if (sharedTex.smoke) return sharedTex.smoke;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  const puffs = [
    [64, 64, 48, 0.34],
    [46, 56, 34, 0.24],
    [82, 58, 36, 0.22],
    [54, 78, 32, 0.2],
    [76, 76, 30, 0.18],
  ];
  for (const [x, y, r, a] of puffs) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(235,238,248,${a})`);
    g.addColorStop(0.55, `rgba(205,212,228,${a * 0.45})`);
    g.addColorStop(1, "rgba(180,190,210,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  sharedTex.smoke = new THREE.CanvasTexture(c);
  sharedTex.smoke.needsUpdate = true;
  return sharedTex.smoke;
}

export function getSharedFireworkTextures() {
  return [getSparkTexture(), getFlareTexture(), getSmokeTexture()];
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

// Distribusi titik hampir merata di permukaan bola (Fibonacci sphere + jitter kecil)
// agar cangkang bunga kembang api terlihat bulat rapi seperti aslinya.
function sampleShellDir(index, total, jitter = 0.08) {
  const y = 1 - ((index + 0.5) / total) * 2;
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const golden = 2.399963229728653 * index;
  const dx = Math.cos(golden) * r + (Math.random() - 0.5) * jitter;
  const dy = y + (Math.random() - 0.5) * jitter;
  const dz = (Math.sin(golden) * r + (Math.random() - 0.5) * jitter) * 0.68;
  const len = Math.hypot(dx, dy, dz) || 1;
  return [dx / len, dy / len, dz / len];
}

export function createFireworksSystem({
  scene,
  glowTexture,
  quality,
  reducedMotion = false,
  layout,
  crackerStrings = [],
  isFestiveNow,
}) {
  const enabled = quality.maxFireworks > 0 && !reducedMotion;
  const sparkTex = getSparkTexture();
  const flareTex = getFlareTexture();
  const smokeTex = getSmokeTexture();

  const rockets = [];
  const bursts = [];
  const flashes = [];
  const smokePuffs = [];
  const scheduled = [];

  let clockTime = 0;
  let nextLaunchAt = 0.75;
  let salvoDoneFor = null;
  const fountainXs = [-0.75, -0.25, 0.25, 0.75].map((f) => layout.browseCx + f * (layout.spread / 2));
  let nextFountainAt = [1.8, 3.2, 2.4, 4.1];
  let nextTipPopAt = 4.6;

  // Warna kerja sementara (menghindari alokasi di loop per frame).
  const whiteHot = new THREE.Color("#fff7e2");
  const warmEmber = new THREE.Color("#ff8e3c");
  const tmpCol = new THREE.Color();

  // Pool percikan ekor roket yang jatuh mengikuti gravitasi.
  const MAX_ROCKET_SPARKS = quality.isLow ? 160 : 420;
  const rSparkPos = new Float32Array(MAX_ROCKET_SPARKS * 3);
  const rSparkCol = new Float32Array(MAX_ROCKET_SPARKS * 3);
  const rSparkVel = new Float32Array(MAX_ROCKET_SPARKS * 3);
  const rSparkAge = new Float32Array(MAX_ROCKET_SPARKS);
  const rSparkLife = new Float32Array(MAX_ROCKET_SPARKS);
  rSparkAge.fill(999);
  for (let i = 0; i < MAX_ROCKET_SPARKS; i++) {
    rSparkPos[i * 3 + 1] = -999;
  }
  const rSparkGeo = new THREE.BufferGeometry();
  rSparkGeo.setAttribute("position", new THREE.BufferAttribute(rSparkPos, 3));
  rSparkGeo.setAttribute("color", new THREE.BufferAttribute(rSparkCol, 3));
  const rSparkMat = new THREE.PointsMaterial({
    map: sparkTex,
    size: quality.isLow ? 0.16 : 0.19,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
    fog: false,
  });
  const rSparkPoints = new THREE.Points(rSparkGeo, rSparkMat);
  rSparkPoints.frustumCulled = false;
  if (enabled) scene.add(rSparkPoints);
  let rSparkCursor = 0;

  function emitRocketSpark(x, y, z, baseHex = "#ffd27a", vxBase = 0, vyBase = -0.6) {
    const i = rSparkCursor;
    rSparkCursor = (rSparkCursor + 1) % MAX_ROCKET_SPARKS;
    rSparkPos[i * 3] = x + (Math.random() - 0.5) * 0.05;
    rSparkPos[i * 3 + 1] = y + (Math.random() - 0.5) * 0.05;
    rSparkPos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.05;
    rSparkVel[i * 3] = vxBase + (Math.random() - 0.5) * 0.55;
    rSparkVel[i * 3 + 1] = vyBase + randRange(-0.9, -0.1);
    rSparkVel[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
    rSparkAge[i] = 0;
    rSparkLife[i] = randRange(0.28, 0.58);
    tmpCol.set(baseHex).lerp(whiteHot, 0.38);
    rSparkCol[i * 3] = tmpCol.r;
    rSparkCol[i * 3 + 1] = tmpCol.g;
    rSparkCol[i * 3 + 2] = tmpCol.b;
  }

  function addFlash(pos, colorHex, age = 0, scaleMul = 1) {
    const c = new THREE.Color(colorHex);
    // Tahap 1: kilatan inti putih panas singkat dengan flare 4 arah.
    const core = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: flareTex,
        color: whiteHot.clone(),
        transparent: true,
        opacity: 0.98,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    core.position.copy(pos);
    core.scale.setScalar(1.9 * scaleMul);
    scene.add(core);
    flashes.push({
      sprite: core,
      born: clockTime - age,
      life: 0.16,
      startScale: 1.45 * scaleMul,
      endScale: 3.1 * scaleMul,
      baseOpacity: 0.96,
    });

    // Tahap 2: pendar warna ledakan di langit malam.
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(),
        color: c,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    halo.position.copy(pos);
    halo.scale.setScalar(2.8 * scaleMul);
    scene.add(halo);
    flashes.push({
      sprite: halo,
      born: clockTime - age,
      life: 0.72,
      startScale: 2.2 * scaleMul,
      endScale: 5.2 * scaleMul,
      baseOpacity: 0.62,
    });
  }

  function addSmoke(pos, colorHex, age = 0, sizeMul = 1) {
    if (quality.isLow) return;
    const count = 2;
    const tint = new THREE.Color(colorHex).lerp(new THREE.Color("#cfd7e6"), 0.52);
    for (let i = 0; i < count; i++) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: smokeTex,
          color: tint.clone(),
          transparent: true,
          opacity: 0.12,
          depthWrite: false,
          fog: false,
        })
      );
      sprite.position.set(
        pos.x + (Math.random() - 0.5) * 0.55,
        pos.y + (Math.random() - 0.5) * 0.45,
        pos.z - 0.15 - i * 0.08
      );
      scene.add(sprite);
      smokePuffs.push({
        sprite,
        born: clockTime - age,
        life: randRange(3.2, 4.6),
        startScale: randRange(1.4, 2.0) * sizeMul,
        endScale: randRange(4.1, 5.4) * sizeMul,
        baseOpacity: randRange(0.085, 0.13),
        driftX: (Math.random() - 0.5) * 0.22,
        driftY: randRange(0.12, 0.28),
        baseColor: new THREE.Color(colorHex),
      });
    }
  }

  function makeBurst({
    pos,
    count,
    color,
    secondaryColor = null,
    speed,
    life,
    gravity,
    drag = 1.05,
    upBias = 0,
    size = 0.24,
    kind = "peony",
    trailLen = 0,
    age = 0,
    shellTilt = Math.random() * Math.PI,
    shellRoll = (Math.random() - 0.5) * 0.65,
    hasCrackle = false,
  }) {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const baseColors = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const lifes = new Float32Array(count);
    const splitFlags = kind === "crossette" ? new Uint8Array(count) : null;

    const cPrimary = new THREE.Color(color);
    const cSecondary = new THREE.Color(secondaryColor || color);
    const hasTrail = trailLen >= 2;
    const history = hasTrail ? new Float32Array(count * trailLen * 3) : null;
    const linePos = hasTrail ? new Float32Array(count * (trailLen - 1) * 2 * 3) : null;
    const lineCol = hasTrail ? new Float32Array(count * (trailLen - 1) * 2 * 3) : null;

    const cosT = Math.cos(shellTilt);
    const sinT = Math.sin(shellTilt);
    const cosR = Math.cos(shellRoll);
    const sinR = Math.sin(shellRoll);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;

      let vx = 0;
      let vy = 0;
      let vz = 0;
      let useSecondary = false;

      if (kind === "ring") {
        const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.04;
        const sp = speed * randRange(0.95, 1.05);
        const rx = Math.cos(a) * sp;
        const ry = Math.sin(a) * sp;
        // Rotasi cincin Saturn di ruang 3D agar selalu tampak elegan.
        vx = rx * cosR - ry * cosT * sinR;
        vy = rx * sinR + ry * cosT * cosR + upBias;
        vz = ry * sinT * 0.72;
      } else if (kind === "peony" || kind === "chrysanthemum" || kind === "strobe") {
        const [dx, dy, dz] = sampleShellDir(i, count, kind === "chrysanthemum" ? 0.06 : 0.1);
        const spMul =
          kind === "chrysanthemum"
            ? randRange(0.88, 1.06)
            : secondaryColor && i % 3 === 0
              ? randRange(0.48, 0.62)
              : randRange(0.82, 1.08);
        if (secondaryColor && i % 3 === 0) useSecondary = true;
        const sp = speed * spMul;
        vx = dx * sp;
        vy = dy * sp + upBias;
        vz = dz * sp;
      } else if (kind === "willow") {
        const [dx, dy, dz] = sampleShellDir(i, count, 0.14);
        const sp = speed * randRange(0.76, 1.08);
        vx = dx * sp;
        vy = dy * sp + 0.18 + upBias;
        vz = dz * sp;
      } else if (kind === "crossette") {
        const [dx, dy, dz] = sampleShellDir(i, count, 0.16);
        const sp = speed * randRange(0.9, 1.1);
        vx = dx * sp;
        vy = dy * sp + upBias;
        vz = dz * sp;
      } else {
        // cracker / fountain
        const theta = Math.random() * Math.PI * 2;
        const spread = kind === "cracker" ? 0.6 : 0.9;
        const sp = speed * randRange(0.45, 1.05);
        vx = Math.cos(theta) * sp * spread;
        vy = Math.abs(Math.sin(theta)) * sp * 0.65 + upBias + randRange(-0.2, 0.35);
        vz = Math.sin(theta) * sp * 0.35;
      }

      velocities[i * 3] = vx;
      velocities[i * 3 + 1] = vy;
      velocities[i * 3 + 2] = vz;
      phases[i] = Math.random() * Math.PI * 2;
      lifes[i] = life * randRange(0.84, 1.06);

      const chosen = useSecondary ? cSecondary : cPrimary;
      const whiteMix = Math.random() < 0.14 ? 0.72 : randRange(0.0, 0.22);
      tmpCol.copy(chosen).lerp(whiteHot, whiteMix);
      baseColors[i * 3] = tmpCol.r;
      baseColors[i * 3 + 1] = tmpCol.g;
      baseColors[i * 3 + 2] = tmpCol.b;
      colors[i * 3] = whiteHot.r;
      colors[i * 3 + 1] = whiteHot.g;
      colors[i * 3 + 2] = whiteHot.b;

      if (hasTrail) {
        const hBase = i * trailLen * 3;
        for (let k = 0; k < trailLen; k++) {
          history[hBase + k * 3] = pos.x;
          history[hBase + k * 3 + 1] = pos.y;
          history[hBase + k * 3 + 2] = pos.z;
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      map: sparkTex,
      size,
      vertexColors: true,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
      fog: false,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    scene.add(points);

    let lines = null;
    if (hasTrail) {
      const lGeo = new THREE.BufferGeometry();
      lGeo.setAttribute("position", new THREE.BufferAttribute(linePos, 3));
      lGeo.setAttribute("color", new THREE.BufferAttribute(lineCol, 3));
      const lMat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      lines = new THREE.LineSegments(lGeo, lMat);
      lines.frustumCulled = false;
      scene.add(lines);
    }

    const burst = {
      points,
      lines,
      velocities,
      baseColors,
      phases,
      lifes,
      history,
      trailLen,
      splitFlags,
      born: clockTime - age,
      life,
      gravity,
      drag,
      kind,
      baseSize: size,
      color,
      hasCrackle,
      crackleDone: false,
    };
    bursts.push(burst);

    if (age > 0) {
      const steps = Math.min(18, Math.max(4, Math.ceil(age / 0.05)));
      const subDt = age / steps;
      for (let s = 0; s < steps; s++) {
        stepBurst(burst, subDt, (s + 1) * subDt);
      }
    }
    return burst;
  }

  function stepBurst(b, dt, ageNow) {
    const pos = b.points.geometry.attributes.position.array;
    const col = b.points.geometry.attributes.color.array;
    const count = pos.length / 3;
    const dragF = Math.exp(-dt * b.drag);
    const linePos = b.lines ? b.lines.geometry.attributes.position.array : null;
    const lineCol = b.lines ? b.lines.geometry.attributes.color.array : null;
    const tLen = b.trailLen;

    for (let i = 0; i < count; i++) {
      const j = i * 3;
      const p = clamp01(ageNow / b.lifes[i]);

      // Geser riwayat ekor sebelum memperbarui posisi kepala.
      if (b.history) {
        const hBase = i * tLen * 3;
        for (let k = tLen - 1; k > 0; k--) {
          b.history[hBase + k * 3] = b.history[hBase + (k - 1) * 3];
          b.history[hBase + k * 3 + 1] = b.history[hBase + (k - 1) * 3 + 1];
          b.history[hBase + k * 3 + 2] = b.history[hBase + (k - 1) * 3 + 2];
        }
      }

      // Sedikit turbulensi udara agar arah bintang tidak terasa kaku seperti vektor matematika.
      if (b.kind === "willow" || b.kind === "chrysanthemum") {
        b.velocities[j] += Math.sin(ageNow * 4.5 + b.phases[i]) * dt * 0.14;
      }

      b.velocities[j] *= dragF;
      b.velocities[j + 1] = b.velocities[j + 1] * dragF + b.gravity * dt;
      b.velocities[j + 2] *= dragF;

      pos[j] += b.velocities[j] * dt;
      pos[j + 1] += b.velocities[j + 1] * dt;
      pos[j + 2] += b.velocities[j + 2] * dt;

      if (b.history) {
        const hBase = i * tLen * 3;
        b.history[hBase] = pos[j];
        b.history[hBase + 1] = pos[j + 1];
        b.history[hBase + 2] = pos[j + 2];
      }

      // Kurva pendinginan warna bintang: putih panas -> warna pigmen -> bara hangat -> padam.
      const br = b.baseColors[j];
      const bg = b.baseColors[j + 1];
      const bb = b.baseColors[j + 2];
      let r;
      let g;
      let bl;
      if (p < 0.14) {
        const k = p / 0.14;
        r = whiteHot.r + (br - whiteHot.r) * k;
        g = whiteHot.g + (bg - whiteHot.g) * k;
        bl = whiteHot.b + (bb - whiteHot.b) * k;
      } else if (p < 0.68) {
        r = br;
        g = bg;
        bl = bb;
      } else {
        const k = (p - 0.68) / 0.32;
        const coolK = b.kind === "willow" ? k * 0.6 : k * 0.72;
        r = br + (warmEmber.r - br) * coolK;
        g = bg + (warmEmber.g - bg) * coolK;
        bl = bb + (warmEmber.b - bb) * coolK;
      }

      // Redup halus + kedip asinkron realistis untuk tipe strobe/willow tips.
      let alpha = p >= 1 ? 0 : Math.pow(1 - p, b.kind === "willow" ? 1.25 : 1.55);
      if (b.kind === "strobe") {
        const tw = Math.sin(ageNow * (22 + (b.phases[i] % 10)) + b.phases[i] * 3.1);
        alpha *= tw > 0.15 ? 1.15 : 0.08;
      } else if (b.kind === "willow" && p > 0.52) {
        const glitter = Math.sin(ageNow * 28 + b.phases[i] * 4.7);
        alpha *= glitter > 0.25 ? 1.15 : 0.45;
      } else if (b.kind === "chrysanthemum" && p > 0.75) {
        alpha *= 0.72 + Math.sin(ageNow * 34 + b.phases[i] * 2.5) * 0.28;
      }

      col[j] = r * alpha;
      col[j + 1] = g * alpha;
      col[j + 2] = bl * alpha;

      // Crossette: setiap bintang utama pecah menjadi percikan sekunder 4 arah.
      if (b.splitFlags && !b.splitFlags[i] && p > 0.42 + (b.phases[i] % 1) * 0.1) {
        b.splitFlags[i] = 1;
        const spPos = new THREE.Vector3(pos[j], pos[j + 1], pos[j + 2]);
        makeBurst({
          pos: spPos,
          count: quality.isLow ? 4 : 6,
          color: b.color,
          speed: randRange(1.05, 1.45),
          life: randRange(0.75, 1.05),
          gravity: -0.95,
          drag: 1.55,
          size: 0.16,
          kind: "cracker",
          trailLen: quality.isLow ? 0 : 4,
        });
        if (!quality.isLow && Math.random() < 0.55) {
          addFlash(spPos, "#fff4d6", 0, 0.28);
        }
      }

      // Perbarui segmen garis ekor yang melengkung dan memudar ke belakang.
      if (linePos && lineCol) {
        const hBase = i * tLen * 3;
        const lBase = i * (tLen - 1) * 6;
        const tailAlpha = b.kind === "willow" ? 0.92 : b.kind === "chrysanthemum" ? 0.88 : 0.74;
        for (let k = 0; k < tLen - 1; k++) {
          const out = lBase + k * 6;
          linePos[out] = b.history[hBase + k * 3];
          linePos[out + 1] = b.history[hBase + k * 3 + 1];
          linePos[out + 2] = b.history[hBase + k * 3 + 2];
          linePos[out + 3] = b.history[hBase + (k + 1) * 3];
          linePos[out + 4] = b.history[hBase + (k + 1) * 3 + 1];
          linePos[out + 5] = b.history[hBase + (k + 1) * 3 + 2];

          const f0 = Math.pow(1 - k / (tLen - 1), 1.45) * alpha * tailAlpha;
          const f1 = Math.pow(1 - (k + 1) / (tLen - 1), 1.45) * alpha * tailAlpha;
          lineCol[out] = r * f0;
          lineCol[out + 1] = g * f0;
          lineCol[out + 2] = bl * f0;
          lineCol[out + 3] = r * f1 * 0.85;
          lineCol[out + 4] = g * f1 * 0.75;
          lineCol[out + 5] = bl * f1 * 0.65;
        }
      }
    }

    b.points.geometry.attributes.position.needsUpdate = true;
    b.points.geometry.attributes.color.needsUpdate = true;
    if (b.lines) {
      b.lines.geometry.attributes.position.needsUpdate = true;
      b.lines.geometry.attributes.color.needsUpdate = true;
    }

    // Sedikit letupan crackle perak acak di akhir masa chrysanthemum.
    if (b.hasCrackle && !b.crackleDone && ageNow > b.life * 0.68 && !quality.isLow) {
      b.crackleDone = true;
      const pops = Math.min(5, Math.floor(count / 24));
      for (let k = 0; k < pops; k++) {
        const pick = Math.floor(Math.random() * count) * 3;
        const pPos = new THREE.Vector3(pos[pick], pos[pick + 1], pos[pick + 2]);
        makeBurst({
          pos: pPos,
          count: 8,
          color: "#fff4d6",
          speed: 0.72,
          life: 0.42,
          gravity: -1.1,
          drag: 2.2,
          size: 0.14,
          kind: "cracker",
        });
      }
    }
  }

  function explode(pos, age = 0, forcedColor = null) {
    const roll = Math.random();
    let kind;
    if (roll < 0.3) kind = "chrysanthemum";
    else if (roll < 0.52) kind = "peony";
    else if (roll < 0.72) kind = "willow";
    else if (roll < 0.84) kind = "ring";
    else if (roll < 0.92) kind = "crossette";
    else kind = "strobe";

    const pair = COMPLEMENT_PAIRS[Math.floor(Math.random() * COMPLEMENT_PAIRS.length)];
    const color =
      kind === "willow"
        ? Math.random() < 0.75 ? "#ffd166" : "#fff0cc"
        : forcedColor || (kind === "peony" ? pair[0] : FIREWORK_PALETTE[Math.floor(Math.random() * FIREWORK_PALETTE.length)]);
    const secondaryColor =
      kind === "peony" ? pair[1] : kind === "ring" ? pair[1] : null;

    const isLow = quality.isLow;
    if (kind === "chrysanthemum") {
      makeBurst({
        pos, age, kind, color,
        count: isLow ? 58 : 112,
        speed: randRange(3.2, 4.1),
        life: randRange(2.4, 3.0),
        gravity: -0.78,
        drag: 1.28,
        size: isLow ? 0.2 : 0.23,
        trailLen: isLow ? 5 : 8,
        hasCrackle: Math.random() < 0.4,
      });
    } else if (kind === "peony") {
      makeBurst({
        pos, age, kind, color, secondaryColor,
        count: isLow ? 56 : 108,
        speed: randRange(2.9, 3.8),
        life: randRange(2.1, 2.7),
        gravity: -0.72,
        drag: 1.38,
        size: isLow ? 0.23 : 0.27,
        trailLen: isLow ? 3 : 5,
      });
    } else if (kind === "willow") {
      makeBurst({
        pos, age, kind, color,
        count: isLow ? 48 : 88,
        speed: randRange(2.8, 3.55),
        life: randRange(3.6, 4.35),
        gravity: -1.18,
        drag: 1.35,
        size: isLow ? 0.2 : 0.22,
        trailLen: isLow ? 6 : 11,
      });
    } else if (kind === "ring") {
      const ringTilt = Math.random() * Math.PI;
      const ringRoll = (Math.random() - 0.5) * 0.7;
      makeBurst({
        pos, age, kind: "ring", color,
        count: isLow ? 46 : 84,
        speed: randRange(3.0, 3.7),
        life: randRange(2.1, 2.55),
        gravity: -0.58,
        drag: 1.32,
        size: isLow ? 0.22 : 0.26,
        trailLen: isLow ? 4 : 6,
        shellTilt: ringTilt,
        shellRoll: ringRoll,
      });
      // Inti bulat kontras di dalam cincin Saturn.
      makeBurst({
        pos, age, kind: "peony", color: secondaryColor,
        count: isLow ? 20 : 38,
        speed: randRange(1.3, 1.75),
        life: randRange(1.5, 1.9),
        gravity: -0.62,
        drag: 1.45,
        size: isLow ? 0.19 : 0.22,
        trailLen: isLow ? 3 : 4,
      });
    } else if (kind === "crossette") {
      makeBurst({
        pos, age, kind, color,
        count: isLow ? 12 : 18,
        speed: randRange(3.3, 4.0),
        life: randRange(2.2, 2.7),
        gravity: -0.82,
        drag: 1.15,
        size: isLow ? 0.26 : 0.31,
        trailLen: isLow ? 5 : 7,
      });
    } else {
      makeBurst({
        pos, age, kind: "strobe", color,
        count: isLow ? 52 : 98,
        speed: randRange(2.9, 3.7),
        life: randRange(2.8, 3.5),
        gravity: -0.68,
        drag: 1.32,
        size: isLow ? 0.24 : 0.28,
        trailLen: isLow ? 3 : 4,
      });
    }

    const flashScale = kind === "willow" ? 1.12 : kind === "crossette" ? 1.05 : 1.0;
    addFlash(pos, color, age, flashScale);
    addSmoke(pos, color, age, flashScale);

    // Ledakan susulan berantai sesekali untuk tampilan meriah alami.
    if (age === 0 && !isLow && Math.random() < 0.24) {
      scheduled.push({
        at: clockTime + randRange(0.45, 0.7),
        fn: () => {
          const offsetPos = pos
            .clone()
            .add(new THREE.Vector3((Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 0.9, 0));
          addFlash(offsetPos, secondaryColor || color, 0, 0.65);
          makeBurst({
            pos: offsetPos,
            count: 42,
            color: secondaryColor || color,
            speed: randRange(1.8, 2.4),
            life: randRange(1.6, 2.1),
            gravity: -0.78,
            drag: 1.45,
            size: 0.2,
            kind: "chrysanthemum",
            trailLen: 5,
          });
        },
      });
    }
  }

  function launchRocket(t, age = 0) {
    const color = FIREWORK_PALETTE[Math.floor(Math.random() * FIREWORK_PALETTE.length)];
    const startX = layout.browseCx + (Math.random() - 0.5) * Math.max(3, layout.spread);
    const z = -6.5 - Math.random() * 1.8;
    const from = new THREE.Vector3(startX, -3.35, z);
    const to = new THREE.Vector3(
      startX + (Math.random() - 0.5) * 2.1,
      2.05 + Math.random() * 1.65,
      z
    );
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sparkTex,
        color: whiteHot.clone().lerp(new THREE.Color("#ffd27a"), 0.35),
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    sprite.scale.setScalar(0.5);
    sprite.position.copy(from);
    scene.add(sprite);

    rockets.push({
      sprite,
      color,
      born: t - age,
      duration: randRange(1.35, 1.95),
      from,
      to,
      wobblePhase: Math.random() * Math.PI * 2,
      wobbleAmp: randRange(0.035, 0.085),
      sparkAcc: 0,
      lastX: from.x,
      lastY: from.y,
    });
  }

  function celebrate(n) {
    if (!enabled) return;
    const cap = isFestiveNow() ? n : Math.min(n, quality.maxFireworks);
    for (let i = 0; i < cap; i++) {
      scheduled.push({ at: clockTime + i * randRange(0.14, 0.24), fn: () => launchRocket(clockTime) });
    }
  }

  function seedHeroOpening() {
    if (!enabled) return;
    explode(new THREE.Vector3(layout.browseCx - 1.5, 2.65, -6.9), 0.72, "#ffd166");
    launchRocket(0, 0.75);
  }

  function update(t, dt) {
    clockTime = t;
    if (!enabled) return;

    const festive = isFestiveNow();
    const nowDate = new Date();
    const salvoKey = `${nowDate.getFullYear()}-01-01-00`;
    if (festive && nowDate.getMinutes() === 0 && salvoDoneFor !== salvoKey) {
      salvoDoneFor = salvoKey;
      celebrate(6);
    }

    for (let i = scheduled.length - 1; i >= 0; i--) {
      if (t >= scheduled[i].at) {
        scheduled[i].fn();
        scheduled.splice(i, 1);
      }
    }

    const maxActive = festive ? (quality.isLow ? 4 : 9) : quality.maxFireworks;
    const activeBig = rockets.length + bursts.filter((b) => b.kind !== "cracker").length;
    if (t >= nextLaunchAt) {
      if (activeBig < maxActive) {
        launchRocket(t);
        nextLaunchAt = t + (festive ? randRange(0.35, 0.68) : randRange(0.95, 1.75));
      } else {
        nextLaunchAt = t + 0.4;
      }
    }

    // Air mancur percikan dari cakrawala (desktop / mid-high).
    if (!quality.isLow) {
      fountainXs.forEach((x, i) => {
        if (t >= nextFountainAt[i]) {
          makeBurst({
            pos: new THREE.Vector3(x, -2.95, -4.2),
            count: 26,
            color: i % 2 ? "#ffd93d" : "#ff4d3d",
            speed: 1.15,
            life: 0.95,
            gravity: -2.9,
            drag: 0.9,
            upBias: 1.9,
            size: 0.16,
            kind: "cracker",
            trailLen: 4,
          });
          nextFountainAt[i] = t + (festive ? randRange(1.6, 3.0) : randRange(3.2, 6.2));
        }
      });
    }

    // Letupan kecil di ujung untaian petasan merah.
    if (t >= nextTipPopAt && crackerStrings.length) {
      const grp = crackerStrings[Math.floor(Math.random() * crackerStrings.length)];
      const tip = new THREE.Vector3(grp.position.x, grp.position.y - grp.userData.len, grp.position.z);
      addFlash(tip, "#ff7b54", 0, 0.25);
      makeBurst({
        pos: tip,
        count: 18,
        color: "#ff5038",
        speed: 0.95,
        life: 0.6,
        gravity: -2.4,
        drag: 1.5,
        upBias: 0.45,
        size: 0.15,
        kind: "cracker",
      });
      nextTipPopAt = t + randRange(3.5, 7.6);
    }

    // Update roket balistik & taburkan percikan ekor gravitasi.
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      const p = clamp01((t - r.born) / r.duration);
      const easeY = 1 - Math.pow(1 - p, 2.2); // melesat cepat lalu melambat di puncak
      const x =
        r.from.x +
        (r.to.x - r.from.x) * p +
        Math.sin(p * 11 + r.wobblePhase) * r.wobbleAmp * (1 - p * 0.4);
      const y = r.from.y + (r.to.y - r.from.y) * easeY;
      const z = r.from.z + (r.to.z - r.from.z) * p;
      const vx = (x - r.lastX) / Math.max(dt, 0.008);
      const vy = (y - r.lastY) / Math.max(dt, 0.008);
      r.lastX = x;
      r.lastY = y;
      r.sprite.position.set(x, y, z);
      r.sprite.scale.setScalar(0.36 + (1 - p * 0.4) * 0.28 + Math.sin(t * 48 + r.wobblePhase) * 0.05);

      r.sparkAcc += dt * (quality.isLow ? 34 : 72) * (1 - p * 0.45);
      while (r.sparkAcc >= 1) {
        r.sparkAcc -= 1;
        emitRocketSpark(x, y - 0.08, z, "#ffd27a", -vx * 0.08, Math.min(-0.35, -vy * 0.16));
      }

      if (p >= 1) {
        explode(r.to.clone(), 0, r.color);
        scene.remove(r.sprite);
        r.sprite.material.dispose();
        rockets.splice(i, 1);
      }
    }

    // Update pool percikan ekor roket.
    for (let i = 0; i < MAX_ROCKET_SPARKS; i++) {
      if (rSparkAge[i] >= rSparkLife[i]) {
        rSparkPos[i * 3 + 1] = -999;
        continue;
      }
      rSparkAge[i] += dt;
      const p = clamp01(rSparkAge[i] / rSparkLife[i]);
      const j = i * 3;
      const dragF = Math.exp(-dt * 2.1);
      rSparkVel[j] *= dragF;
      rSparkVel[j + 1] = rSparkVel[j + 1] * dragF - 1.65 * dt;
      rSparkVel[j + 2] *= dragF;
      rSparkPos[j] += rSparkVel[j] * dt;
      rSparkPos[j + 1] += rSparkVel[j + 1] * dt;
      rSparkPos[j + 2] += rSparkVel[j + 2] * dt;

      const fade = Math.pow(1 - p, 1.5);
      rSparkCol[j] = (1.0 - p * 0.1) * fade;
      rSparkCol[j + 1] = (0.82 - p * 0.42) * fade;
      rSparkCol[j + 2] = (0.45 - p * 0.35) * fade;
    }
    rSparkGeo.attributes.position.needsUpdate = true;
    rSparkGeo.attributes.color.needsUpdate = true;

    // Update ledakan aktif.
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      const age = t - b.born;
      const p = age / b.life;
      if (p >= 1.08) {
        scene.remove(b.points);
        b.points.geometry.dispose();
        b.points.material.dispose();
        if (b.lines) {
          scene.remove(b.lines);
          b.lines.geometry.dispose();
          b.lines.material.dispose();
        }
        bursts.splice(i, 1);
        continue;
      }
      stepBurst(b, dt, age);
      b.points.material.size = b.baseSize * (1 - clamp01(p) * 0.38);
    }

    // Update kilatan inti & glow atmosferik.
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i];
      const p = (t - f.born) / f.life;
      if (p >= 1) {
        scene.remove(f.sprite);
        f.sprite.material.dispose();
        flashes.splice(i, 1);
      } else {
        const ease = 1 - Math.pow(1 - p, 2);
        f.sprite.material.opacity = f.baseOpacity * Math.pow(1 - p, 1.85);
        f.sprite.scale.setScalar(f.startScale + (f.endScale - f.startScale) * ease);
      }
    }

    // Update kepulan asap tipis tersinari warna ledakan.
    for (let i = smokePuffs.length - 1; i >= 0; i--) {
      const s = smokePuffs[i];
      const p = (t - s.born) / s.life;
      if (p >= 1) {
        scene.remove(s.sprite);
        s.sprite.material.dispose();
        smokePuffs.splice(i, 1);
      } else {
        const fadeIn = Math.min(1, p / 0.14);
        const fadeOut = Math.pow(1 - p, 1.35);
        s.sprite.material.opacity = s.baseOpacity * fadeIn * fadeOut;
        s.sprite.scale.setScalar(s.startScale + (s.endScale - s.startScale) * Math.pow(p, 0.72));
        s.sprite.position.x += s.driftX * dt;
        s.sprite.position.y += s.driftY * dt;
        // Warna asap perlahan mendingin dari warna ledakan menuju biru-abu langit malam.
        const cool = clamp01(p * 1.6);
        tmpCol.copy(s.baseColor).lerp(new THREE.Color("#22304f"), cool);
        s.sprite.material.color.copy(tmpCol);
      }
    }
  }

  function dispose() {
    for (const r of rockets) {
      scene.remove(r.sprite);
      r.sprite.material.dispose();
    }
    rockets.length = 0;

    for (const b of bursts) {
      scene.remove(b.points);
      b.points.geometry.dispose();
      b.points.material.dispose();
      if (b.lines) {
        scene.remove(b.lines);
        b.lines.geometry.dispose();
        b.lines.material.dispose();
      }
    }
    bursts.length = 0;

    for (const f of flashes) {
      scene.remove(f.sprite);
      f.sprite.material.dispose();
    }
    flashes.length = 0;

    for (const s of smokePuffs) {
      scene.remove(s.sprite);
      s.sprite.material.dispose();
    }
    smokePuffs.length = 0;

    if (rSparkPoints.parent === scene) scene.remove(rSparkPoints);
    rSparkGeo.dispose();
    rSparkMat.dispose();
  }

  return {
    celebrate,
    seedHeroOpening,
    update,
    dispose,
    sharedTextures: [sparkTex, flareTex, smokeTex],
  };
}
