import * as THREE from "three";

// Tekstur Bumi prosedural (tanpa gambar eksternal) dengan 3D seamless fBM noise:
// - Laut dalam biru indigo -> samudra safir -> perairan dangkal toska di pesisir
// - Daratan hijau berlapis (pantai hangat, hutan zamrud, padang zaitun, pegunungan, puncak tipis)
// - Bump map relief topografi + roughness map (laut memantul lembut, daratan matte)
// - Lampu kota hangat berkelompok di pesisir/dataran rendah
// - Lapisan awan tipis berputar perlahan + halo atmosfer biru Fresnel di lengkungan cakrawala

function hash3(x, y, z) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function noise3(x, y, z) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const zf = smooth(z - zi);

  const c000 = hash3(xi, yi, zi);
  const c100 = hash3(xi + 1, yi, zi);
  const c010 = hash3(xi, yi + 1, zi);
  const c110 = hash3(xi + 1, yi + 1, zi);
  const c001 = hash3(xi, yi, zi + 1);
  const c101 = hash3(xi + 1, yi, zi + 1);
  const c011 = hash3(xi, yi + 1, zi + 1);
  const c111 = hash3(xi + 1, yi + 1, zi + 1);

  const x00 = lerp(c000, c100, xf);
  const x10 = lerp(c010, c110, xf);
  const x01 = lerp(c001, c101, xf);
  const x11 = lerp(c011, c111, xf);
  return lerp(lerp(x00, x10, yf), lerp(x01, x11, yf), zf);
}

function fbm3(x, y, z, octaves = 5) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise3(x * freq, y * freq, z * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return sum / norm;
}

function mixRgb(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(lerp(a[0], b[0], k)),
    Math.round(lerp(a[1], b[1], k)),
    Math.round(lerp(a[2], b[2], k)),
  ];
}

const textureCache = new Map();

function buildEarthTextureSet(width, height, octaves) {
  const key = `${width}x${height}x${octaves}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = width;
  colorCanvas.height = height;
  const colorCtx = colorCanvas.getContext("2d");
  const colorImg = colorCtx.createImageData(width, height);

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bumpCtx = bumpCanvas.getContext("2d");
  const bumpImg = bumpCtx.createImageData(width, height);

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = width;
  roughCanvas.height = height;
  const roughCtx = roughCanvas.getContext("2d");
  const roughImg = roughCtx.createImageData(width, height);

  const emissiveCanvas = document.createElement("canvas");
  emissiveCanvas.width = width;
  emissiveCanvas.height = height;
  const emissiveCtx = emissiveCanvas.getContext("2d");
  const emissiveImg = emissiveCtx.createImageData(width, height);

  const cloudCanvas = document.createElement("canvas");
  cloudCanvas.width = width;
  cloudCanvas.height = height;
  const cloudCtx = cloudCanvas.getContext("2d");
  const cloudImg = cloudCtx.createImageData(width, height);

  const SEA_LEVEL = 0.5;
  const ABYSS = [4, 21, 46];
  const DEEP_SEA = [9, 44, 84];
  const MID_SEA = [15, 72, 118];
  const SHELF_SEA = [24, 118, 146];
  const SHALLOW_SEA = [58, 174, 184];
  const FOAM = [164, 224, 232];
  const COAST_SAND = [126, 138, 96];
  const LOWLAND = [31, 108, 58];
  const RAINFOREST = [40, 136, 66];
  const MEADOW = [76, 148, 72];
  const SAVANNA = [104, 130, 68];
  const HIGHLAND = [44, 88, 60];
  const ROCK = [84, 102, 88];
  const PEAK = [158, 180, 188];

  for (let py = 0; py < height; py++) {
    const v = py / (height - 1);
    const lat = (v - 0.5) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);

    for (let px = 0; px < width; px++) {
      const u = px / width;
      const lon = u * Math.PI * 2;
      const sx = cosLat * Math.cos(lon);
      const sy = sinLat;
      const sz = cosLat * Math.sin(lon);

      // Sedikit domain warp agar garis pantai tampak alami seperti benua & kepulauan nyata.
      const wx = fbm3(sx * 1.4 + 2.1, sy * 1.4 + 0.7, sz * 1.4 + 4.3, 3) - 0.5;
      const wz = fbm3(sx * 1.4 + 7.4, sy * 1.4 - 1.9, sz * 1.4 + 1.1, 3) - 0.5;
      const elev = fbm3((sx + wx * 0.42) * 2.55 + 3.2, (sy + wz * 0.25) * 2.55 + 1.4, (sz + wz * 0.42) * 2.55 + 5.7, octaves);
      const moisture = fbm3(sx * 3.8 + 11.2, sy * 3.8 - 4.1, sz * 3.8 + 2.8, 3);
      const detail = noise3(sx * 14.0 + 3.1, sy * 14.0 + 7.3, sz * 14.0 - 2.4);

      const idx = (py * width + px) * 4;
      let rgb;
      let bumpVal;
      let roughVal;
      let emR = 0;
      let emG = 0;
      let emB = 0;

      if (elev < SEA_LEVEL) {
        const d = elev / SEA_LEVEL; // 0 = palung, 1 = garis pantai
        if (d < 0.68) rgb = mixRgb(ABYSS, DEEP_SEA, d / 0.68);
        else if (d < 0.86) rgb = mixRgb(DEEP_SEA, MID_SEA, (d - 0.68) / 0.18);
        else if (d < 0.955) rgb = mixRgb(MID_SEA, SHELF_SEA, (d - 0.86) / 0.095);
        else if (d < 0.992) rgb = mixRgb(SHELF_SEA, SHALLOW_SEA, (d - 0.955) / 0.037);
        else rgb = mixRgb(SHALLOW_SEA, FOAM, (d - 0.992) / 0.008);

        // Gelombang mikro sangat halus pada air.
        const ripple = (detail - 0.5) * 8;
        rgb = [
          Math.max(0, Math.min(255, rgb[0] + ripple * 0.45)),
          Math.max(0, Math.min(255, rgb[1] + ripple * 0.65)),
          Math.max(0, Math.min(255, rgb[2] + ripple * 0.9)),
        ];
        bumpVal = 96 + Math.round((detail - 0.5) * 14);
        roughVal = 56; // laut agak mengilap sehingga pantulan bulan terlihat lembut
      } else {
        const h = (elev - SEA_LEVEL) / (1 - SEA_LEVEL); // 0 = pantai, 1 = puncak
        if (h < 0.045) {
          rgb = mixRgb(COAST_SAND, LOWLAND, h / 0.045);
        } else if (h < 0.28) {
          const lush = mixRgb(LOWLAND, RAINFOREST, Math.max(0, Math.min(1, (h - 0.045) / 0.235)));
          const veg = mixRgb(SAVANNA, MEADOW, moisture);
          rgb = mixRgb(lush, veg, 0.36 + (detail - 0.5) * 0.18);
        } else if (h < 0.52) {
          const mid = mixRgb(MEADOW, HIGHLAND, (h - 0.28) / 0.24);
          rgb = mixRgb(mid, SAVANNA, (1 - moisture) * 0.35);
        } else if (h < 0.72) {
          rgb = mixRgb(HIGHLAND, ROCK, (h - 0.52) / 0.2);
        } else {
          rgb = mixRgb(ROCK, PEAK, Math.min(1, (h - 0.72) / 0.22));
        }

        // Lampu kota lembut berkelompok di dataran rendah & dekat pesisir.
        if (h < 0.22) {
          const cluster = fbm3(sx * 9.5 - 3.3, sy * 9.5 + 8.1, sz * 9.5 + 1.7, 3);
          const pin = hash3(px, py, 97);
          const coastalBonus = h < 0.08 ? 0.06 : 0;
          if (cluster + coastalBonus > 0.68 && pin > 0.88) {
            const strength = Math.min(1, (cluster - 0.62) * 3.8) * (0.65 + pin * 0.35);
            emR = Math.round(255 * strength);
            emG = Math.round(198 * strength);
            emB = Math.round(112 * strength);
          }
        }

        bumpVal = Math.min(255, Math.round(118 + h * 137));
        roughVal = Math.round(215 + h * 26);
      }

      colorImg.data[idx] = rgb[0];
      colorImg.data[idx + 1] = rgb[1];
      colorImg.data[idx + 2] = rgb[2];
      colorImg.data[idx + 3] = 255;

      bumpImg.data[idx] = bumpVal;
      bumpImg.data[idx + 1] = bumpVal;
      bumpImg.data[idx + 2] = bumpVal;
      bumpImg.data[idx + 3] = 255;

      roughImg.data[idx] = roughVal;
      roughImg.data[idx + 1] = roughVal;
      roughImg.data[idx + 2] = roughVal;
      roughImg.data[idx + 3] = 255;

      emissiveImg.data[idx] = emR;
      emissiveImg.data[idx + 1] = emG;
      emissiveImg.data[idx + 2] = emB;
      emissiveImg.data[idx + 3] = 255;

      // Awan tipis memanjang ala pita angin Bumi.
      const cWarp = fbm3(sx * 2.2 + 5.1, sy * 3.4 - 2.3, sz * 2.2 + 8.7, 3);
      const cloudN = fbm3((sx + cWarp * 0.35) * 3.1 + 14.2, sy * 5.2 + 1.1, (sz - cWarp * 0.35) * 3.1 + 6.4, 4);
      const cAlpha = Math.max(0, Math.min(1, (cloudN - 0.54) / 0.28));
      cloudImg.data[idx] = 228;
      cloudImg.data[idx + 1] = 238;
      cloudImg.data[idx + 2] = 252;
      cloudImg.data[idx + 3] = Math.round(cAlpha * cAlpha * 165);
    }
  }

  colorCtx.putImageData(colorImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  emissiveCtx.putImageData(emissiveImg, 0, 0);
  cloudCtx.putImageData(cloudImg, 0, 0);

  const toTex = (canvas, isColor = true) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const set = {
    map: toTex(colorCanvas, true),
    bumpMap: toTex(bumpCanvas, false),
    roughnessMap: toTex(roughCanvas, false),
    emissiveMap: toTex(emissiveCanvas, true),
    cloudMap: toTex(cloudCanvas, true),
  };
  textureCache.set(key, set);
  return set;
}

export function createEarthHorizon({ isLow = false } = {}) {
  const group = new THREE.Group();
  const width = isLow ? 384 : 640;
  const height = isLow ? 192 : 320;
  const octaves = isLow ? 4 : 5;
  const segs = isLow ? 48 : 72;

  const textures = buildEarthTextureSet(width, height, octaves);
  const RADIUS = 15.6;

  // Bola Bumi besar tepat di bawah bingkai agar cakrawala melengkung alami.
  const earthGeo = new THREE.SphereGeometry(RADIUS, segs, Math.round(segs * 0.65));
  const earthMat = new THREE.MeshStandardMaterial({
    map: textures.map,
    bumpMap: textures.bumpMap,
    bumpScale: 0.22,
    roughnessMap: textures.roughnessMap,
    roughness: 0.92,
    metalness: 0.08,
    emissive: new THREE.Color(0xffc97a),
    emissiveMap: textures.emissiveMap,
    emissiveIntensity: 1.45,
    fog: false,
  });
  // Grup kemiringan sumbu agar Bumi & awan berputar mulus mengelilingi poros kutubnya.
  const axisGroup = new THREE.Group();
  axisGroup.rotation.set(0.32, 0, -0.08);
  group.add(axisGroup);

  const earthMesh = new THREE.Mesh(earthGeo, earthMat);
  earthMesh.rotation.y = 1.35;
  axisGroup.add(earthMesh);

  // Cahaya tipis dari bulan agar kontur laut & daratan hijau terlihat nyata tanpa menyilaukan lampion.
  const oceanKey = new THREE.DirectionalLight(0xcbe2ff, 0.5);
  oceanKey.position.set(-14, 18, 12);
  group.add(oceanKey);

  // Lapisan awan lembut semi-transparan di atas permukaan.
  const cloudGeo = new THREE.SphereGeometry(RADIUS + 0.16, segs, Math.round(segs * 0.65));
  const cloudMat = new THREE.MeshStandardMaterial({
    map: textures.cloudMap,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    roughness: 0.95,
    metalness: 0,
    fog: false,
  });
  const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
  cloudMesh.rotation.y = 0.9;
  axisGroup.add(cloudMesh);

  // Halo atmosfer biru tipis (Fresnel limb glow) seperti pemandangan dari orbit rendah.
  const atmoGeo = new THREE.SphereGeometry(RADIUS + 0.52, segs, Math.round(segs * 0.65));
  const atmoMat = new THREE.ShaderMaterial({
    uniforms: {
      uGlowColor: { value: new THREE.Color(0x5ebaff) },
      uRimColor: { value: new THREE.Color(0x2867d6) },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uGlowColor;
      uniform vec3 uRimColor;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vec3 viewDir = normalize(vViewPos);
        float ndotv = clamp(dot(vNormal, viewDir), 0.0, 1.0);
        float rim = pow(1.0 - ndotv, 2.8);
        float inner = pow(1.0 - ndotv, 5.2);
        vec3 col = mix(uRimColor, uGlowColor, clamp(inner * 1.6, 0.0, 1.0));
        gl_FragColor = vec4(col, rim * 0.88);
      }
    `,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    transparent: true,
    depthWrite: false,
  });
  const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
  group.add(atmoMesh);

  // Posisi lengkungan cakrawala di bagian bawah layar.
  group.position.set(0, -18.2, -11.5);
  group.userData = { earthMesh, cloudMesh, sharedTextures: textures };
  return group;
}
