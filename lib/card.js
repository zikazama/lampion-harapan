import { layoutWishText } from "./wish-text";

// Kartu gambar unduhan (1080x1350) gaya 3D: shading silinder, rusuk melengkung,
// specular highlight, rim light, api berkedip, bulan, bukit, lampion latar detail,
// tulisan sangat tebal dengan halo kontras. Dipakai tombol "Unduh kartu gambar".

function shade(hex, f) {
  const n = parseInt(String(hex).replace("#", ""), 16);
  if (Number.isNaN(n)) return hex;
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
}
function luminance(hex) {
  const n = parseInt(String(hex).replace("#", ""), 16);
  if (Number.isNaN(n)) return 0.5;
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
}

// Satu lampion detail di canvas 2D. (cx, cy) pusat, r = jari-jari horizontal.
function drawLantern(ctx, cx, cy, r, color, opts = {}) {
  const ry = r * 1.16;
  // glow
  const glow = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 2.1);
  glow.addColorStop(0, "rgba(255,196,107,0.40)");
  glow.addColorStop(1, "rgba(255,196,107,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, r * 2.1, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.beginPath(); ctx.ellipse(cx, cy, r, ry, 0, 0, Math.PI * 2); ctx.clip();

  // shading silinder: gelap - terang - gelap
  const cyl = ctx.createLinearGradient(cx - r, 0, cx + r, 0);
  cyl.addColorStop(0, shade(color, 0.45));
  cyl.addColorStop(0.28, shade(color, 0.92));
  cyl.addColorStop(0.5, shade(color, 1.16));
  cyl.addColorStop(0.74, shade(color, 0.9));
  cyl.addColorStop(1, shade(color, 0.42));
  ctx.fillStyle = cyl;
  ctx.fillRect(cx - r, cy - ry, r * 2, ry * 2);

  // cahaya api dari bawah-tengah
  const fire = ctx.createRadialGradient(cx, cy + ry * 0.45, 4, cx, cy + ry * 0.45, r * 1.15);
  fire.addColorStop(0, "rgba(255,220,150,0.65)");
  fire.addColorStop(1, "rgba(255,220,150,0)");
  ctx.fillStyle = fire;
  ctx.fillRect(cx - r, cy - ry, r * 2, ry * 2);

  // rusuk melengkung mengikuti bola
  ctx.lineWidth = Math.max(2, r * 0.016);
  for (let i = -4; i <= 4; i++) {
    const fx = i / 4.6;
    ctx.strokeStyle = "rgba(90,45,0,0.30)";
    ctx.beginPath();
    ctx.moveTo(cx + fx * r * 0.42, cy - ry);
    ctx.quadraticCurveTo(cx + fx * r * 1.18, cy, cx + fx * r * 0.42, cy + ry);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.beginPath();
    ctx.moveTo(cx + fx * r * 0.42 + r * 0.02, cy - ry);
    ctx.quadraticCurveTo(cx + fx * r * 1.18 + r * 0.02, cy, cx + fx * r * 0.42 + r * 0.02, cy + ry);
    ctx.stroke();
  }
  // garis horizontal
  ctx.strokeStyle = "rgba(90,45,0,0.12)";
  for (let i = -2; i <= 2; i++) {
    if (!i) continue;
    const y = cy + (i / 3) * ry;
    const w = r * Math.sqrt(Math.max(0, 1 - (i / 3) ** 2));
    ctx.beginPath(); ctx.ellipse(cx, y, w, r * 0.10, 0, 0, Math.PI); ctx.stroke();
  }

  // specular highlight kiri-atas
  const spec = ctx.createRadialGradient(cx - r * 0.42, cy - ry * 0.45, 2, cx - r * 0.42, cy - ry * 0.45, r * 0.75);
  spec.addColorStop(0, "rgba(255,255,255,0.55)");
  spec.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = spec;
  ctx.fillRect(cx - r, cy - ry, r * 2, ry * 2);

  // rim light kanan
  ctx.strokeStyle = "rgba(190,215,255,0.75)";
  ctx.lineWidth = Math.max(3, r * 0.035);
  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.985, ry * 0.985, 0, -Math.PI * 0.38, Math.PI * 0.34);
  ctx.stroke();

  if (opts.text) drawWishText(ctx, cx, cy, r, opts.text, opts.textColor);
  ctx.restore();

  // pita + cincin bambu atas/bawah
  for (const s of [-1, 1]) {
    const y = cy + s * ry * 0.97;
    ctx.fillStyle = shade(color, 0.5);
    ctx.beginPath(); ctx.ellipse(cx, y, r * 0.40, r * 0.13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#9a6428";
    ctx.lineWidth = Math.max(3, r * 0.045);
    ctx.beginPath(); ctx.ellipse(cx, y + s * r * 0.07, r * 0.36, r * 0.10, 0, 0, Math.PI * 2); ctx.stroke();
  }

  // api di mulut bawah
  const fy = cy + ry * 0.98;
  const flame = ctx.createRadialGradient(cx, fy, 1, cx, fy, r * 0.30);
  flame.addColorStop(0, "rgba(255,240,190,0.95)");
  flame.addColorStop(0.4, "rgba(255,180,80,0.75)");
  flame.addColorStop(1, "rgba(255,140,40,0)");
  ctx.fillStyle = flame;
  ctx.beginPath(); ctx.ellipse(cx, fy, r * 0.17, r * 0.30, 0, 0, Math.PI * 2); ctx.fill();

  // tali + label merah
  const ly = cy + ry + r * 0.42;
  ctx.strokeStyle = "rgba(216,201,163,0.9)";
  ctx.lineWidth = Math.max(2, r * 0.014);
  ctx.beginPath(); ctx.moveTo(cx, cy + ry + r * 0.06); ctx.lineTo(cx, ly - r * 0.24); ctx.stroke();
  ctx.save();
  ctx.translate(cx, ly);
  ctx.rotate(opts.tilt ?? 0.06);
  ctx.fillStyle = "#c1272d";
  ctx.fillRect(-r * 0.13, -r * 0.24, r * 0.26, r * 0.48);
  ctx.fillStyle = "#f2c14e";
  ctx.fillRect(-r * 0.085, -r * 0.19, r * 0.17, r * 0.38);
  ctx.restore();
}

function drawWishText(ctx, cx, cy, r, text, textColor) {
  // Sama seperti lampion 3D: kata utuh tidak dipecah, font mengecil
  // fleksibel sampai muat; pecah hanya kata yang pada font minimum
  // masih lebih lebar dari lebar aman kartu.
  const { fontSize, lines: shown } = layoutWishText(text, {
    maxWidth: r * 1.18,
    maxFontSize: r * 0.30,
    minFontSize: r * 0.065,
    maxLines: 7,
    measure: (t, fs) => {
      ctx.font = `900 ${fs}px Georgia, "Times New Roman", serif`;
      return ctx.measureText(t).width;
    },
  });
  const lineH = fontSize * 1.22;
  const darkText = luminance(textColor) < 0.55;

  // cahaya kertas lembut di belakang blok teks
  const soft = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(r * 0.95, shown.length * lineH * 0.8));
  soft.addColorStop(0, darkText ? "rgba(255,248,225,0.60)" : "rgba(10,8,30,0.45)");
  soft.addColorStop(1, "rgba(255,248,225,0)");
  ctx.fillStyle = soft;
  ctx.fillRect(cx - r, cy - r * 1.16, r * 2, r * 2.32);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${fontSize}px Georgia, "Times New Roman", serif`;
  ctx.lineJoin = "round";
  ctx.strokeStyle = darkText ? "rgba(255,250,232,0.95)" : "rgba(8,6,26,0.92)";
  ctx.lineWidth = Math.max(8, fontSize * 0.24);
  ctx.shadowColor = darkText ? "rgba(255,240,200,0.9)" : "rgba(0,0,0,0.85)";
  ctx.shadowBlur = 16;
  shown.forEach((l, i) => {
    const y = cy + (i - (shown.length - 1) / 2) * lineH;
    ctx.strokeText(l, cx, y);
    ctx.strokeText(l, cx, y);
  });
  ctx.shadowBlur = 0;
  ctx.fillStyle = textColor;
  shown.forEach((l, i) => ctx.fillText(l, cx, cy + (i - (shown.length - 1) / 2) * lineH));
}

export function drawCard(canvas, wish, link) {
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");

  const sky = ctx.createLinearGradient(0, 0, 0, 1350);
  sky.addColorStop(0, "#0b1026");
  sky.addColorStop(0.55, "#171238");
  sky.addColorStop(1, "#2a1a4e");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1080, 1350);

  // bintang (deterministik agar kartu konsisten)
  let seed = 42;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.7})`;
    ctx.beginPath();
    ctx.arc(rnd() * 1080, rnd() * 1150, rnd() * 2.2 + 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // bulan + halo
  const moonGlow = ctx.createRadialGradient(880, 190, 10, 880, 190, 190);
  moonGlow.addColorStop(0, "rgba(245,239,220,0.5)");
  moonGlow.addColorStop(1, "rgba(245,239,220,0)");
  ctx.fillStyle = moonGlow;
  ctx.beginPath(); ctx.arc(880, 190, 190, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f5efdc";
  ctx.beginPath(); ctx.arc(880, 190, 62, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(200,190,160,0.5)";
  ctx.beginPath(); ctx.arc(858, 172, 13, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(902, 212, 9, 0, Math.PI * 2); ctx.fill();

  // lampion latar detail, ukuran/kedalaman bervariasi
  const bg = [
    [150, 300, 62, "#ff5d8f"], [950, 470, 48, "#4cc9f0"], [120, 640, 40, "#ffd27a"],
    [930, 800, 70, "#c77dff"], [230, 150, 34, "#95d5b2"], [700, 120, 28, "#ffb454"],
    [90, 950, 52, "#2ec4b6"], [990, 1050, 38, "#ff7a59"],
  ];
  for (const [x, y, r, c] of bg) drawLantern(ctx, x, y, r, c, { tilt: (rnd() - 0.5) * 0.25 });

  // bayangan melayang di bawah lampion utama
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath(); ctx.ellipse(540, 1035, 250, 42, 0, 0, Math.PI * 2); ctx.fill();

  // lampion utama + tulisan
  drawLantern(ctx, 540, 545, 295, wish.lanternColor, {
    text: wish.text, textColor: wish.textColor, tilt: 0.05,
  });

  // Lengkungan Bumi realistis: halo atmosfer biru, laut dalam hingga pesisir toska,
  // benua hijau berlapis, pantulan bulan di air, lampu kota pesisir, dan awan tipis.
  const earthCx = 540;
  const earthCy = 2340;
  const earthR = 1345;

  // Halo atmosfer biru lembut di luar cakrawala
  const atmo = ctx.createRadialGradient(earthCx, earthCy, earthR - 18, earthCx, earthCy, earthR + 96);
  atmo.addColorStop(0, "rgba(94, 186, 255, 0.55)");
  atmo.addColorStop(0.28, "rgba(42, 118, 224, 0.34)");
  atmo.addColorStop(1, "rgba(20, 60, 140, 0)");
  ctx.fillStyle = atmo;
  ctx.beginPath();
  ctx.arc(earthCx, earthCy, earthR + 96, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(earthCx, earthCy, earthR, 0, Math.PI * 2);
  ctx.clip();

  // Lautan dalam -> samudra safir -> tepian toska halus
  const seaGrad = ctx.createRadialGradient(780, 1020, 60, earthCx, earthCy - 40, earthR);
  seaGrad.addColorStop(0, "#1c6e98");
  seaGrad.addColorStop(0.22, "#104a7c");
  seaGrad.addColorStop(0.55, "#082952");
  seaGrad.addColorStop(1, "#03132b");
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, 960, 1080, 420);

  // Perairan dangkal toska di sekitar benua/pulau
  const drawShelf = (cx, cy, rx, ry, rot) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    const g = ctx.createRadialGradient(0, 0, rx * 0.25, 0, 0, rx * 1.18);
    g.addColorStop(0, "rgba(62, 186, 194, 0.55)");
    g.addColorStop(0.65, "rgba(24, 118, 148, 0.3)");
    g.addColorStop(1, "rgba(16, 74, 124, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 1.18, ry * 1.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Benua & kepulauan organik berlapis (pantai olive -> hutan zamrud -> dataran tinggi)
  const continents = [
    {
      shelf: [170, 1215, 290, 130, -0.14],
      points: [[-40, 1160], [65, 1110], [160, 1126], [238, 1104], [322, 1152], [388, 1196], [425, 1264], [372, 1335], [-40, 1365]],
      ridge: [[40, 1195], [148, 1152], [248, 1168], [322, 1230], [268, 1295], [120, 1310]],
      cities: [[120, 1158], [186, 1165], [272, 1172], [312, 1205], [344, 1228], [218, 1228], [142, 1242], [286, 1268]],
    },
    {
      shelf: [925, 1238, 285, 132, 0.16],
      points: [[690, 1255], [758, 1188], [848, 1160], [945, 1125], [1038, 1142], [1120, 1190], [1120, 1365], [660, 1365]],
      ridge: [[790, 1235], [888, 1186], [992, 1192], [1065, 1248], [970, 1308], [835, 1300]],
      cities: [[790, 1205], [860, 1188], [935, 1168], [982, 1196], [1035, 1226], [912, 1248], [826, 1262]],
    },
    {
      shelf: [548, 1126, 118, 42, -0.06],
      points: [[448, 1138], [492, 1106], [552, 1100], [608, 1112], [642, 1136], [596, 1152], [520, 1156], [468, 1148]],
      ridge: [[502, 1120], [568, 1114], [600, 1132], [528, 1138]],
      cities: [[516, 1126], [558, 1120], [590, 1130]],
    },
  ];

  const traceSmooth = (pts) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const cur = pts[i];
      const mx = (prev[0] + cur[0]) / 2;
      const my = (prev[1] + cur[1]) / 2;
      ctx.quadraticCurveTo(prev[0], prev[1], mx, my);
    }
    ctx.closePath();
  };

  for (const c of continents) drawShelf(...c.shelf);

  // Kilau lembut permukaan laut & jalur pantulan bulan
  for (let i = 0; i < 110; i++) {
    const x = rnd() * 1080;
    const y = 1015 + rnd() * 320;
    const w = 14 + rnd() * 52;
    const moonPath = Math.exp(-Math.pow((x - 760) / 185, 2));
    ctx.strokeStyle = `rgba(195, 232, 250, ${0.06 + moonPath * 0.44})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.lineTo(x + w / 2, y);
    ctx.stroke();
  }

  for (const c of continents) {
    // Daratan dasar hijau zamrud + tepian pantai olive-pasir halus
    traceSmooth(c.points);
    const landGrad = ctx.createLinearGradient(0, 1080, 0, 1350);
    landGrad.addColorStop(0, "#3d9452");
    landGrad.addColorStop(0.45, "#256d3d");
    landGrad.addColorStop(1, "#123c26");
    ctx.fillStyle = landGrad;
    ctx.fill();
    ctx.strokeStyle = "rgba(138, 168, 118, 0.45)";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Dataran tinggi / pegunungan hijau zaitun gelap
    traceSmooth(c.ridge);
    ctx.fillStyle = "rgba(28, 72, 46, 0.55)";
    ctx.fill();

    // Gugus lampu kota hangat mengikuti pesisir & dataran rendah
    for (const [cx, cy] of c.cities) {
      for (let k = 0; k < 4; k++) {
        const lx = cx + (rnd() - 0.5) * 38;
        const ly = cy + (rnd() - 0.5) * 26;
        ctx.fillStyle = "rgba(255, 198, 108, 0.25)";
        ctx.beginPath();
        ctx.arc(lx, ly, 7 + rnd() * 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 224, 154, 0.95)";
        ctx.beginPath();
        ctx.arc(lx, ly, 2.2 + rnd() * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Pita awan tipis melayang di atas lautan & daratan
  const clouds = [
    [220, 1088, 165, 22, -0.05],
    [660, 1068, 210, 26, 0.04],
    [940, 1112, 130, 18, 0.08],
    [430, 1218, 180, 24, -0.03],
  ];
  for (const [cx, cy, rx, ry, rot] of clouds) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    const cg = ctx.createRadialGradient(0, 0, 8, 0, 0, rx);
    cg.addColorStop(0, "rgba(228, 240, 255, 0.34)");
    cg.addColorStop(0.55, "rgba(205, 225, 250, 0.14)");
    cg.addColorStop(1, "rgba(205, 225, 250, 0)");
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Garis tipis kilau atmosfer di tepi lengkung Bumi
  ctx.strokeStyle = "rgba(130, 208, 255, 0.72)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(earthCx, earthCy, earthR, Math.PI * 1.32, Math.PI * 1.68);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#fff4e0";
  ctx.font = "700 44px Georgia, serif";
  ctx.shadowColor = "rgba(0,0,0,0.85)";
  ctx.shadowBlur = 12;
  ctx.fillText(`— ${wish.name}`, 540, 1192);
  ctx.font = "600 32px system-ui, sans-serif";
  ctx.globalAlpha = 0.88;
  ctx.fillText(link.replace(/^https?:\/\//, ""), 540, 1244);
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  return canvas;
}
