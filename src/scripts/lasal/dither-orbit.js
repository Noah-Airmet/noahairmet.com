// Live 3D aerial drone loops over the La Sal Mountains in a three-ink 8x8 Bayer
// dithered print (archival paper #F3EEE4, slate #303B48, sandstone #A05B47).
// Ported from la-sal-institute/prototypes/orbit-loops.html with container-scoped
// framing, IntersectionObserver auto-pause, and calm orbital drag.

import * as THREE from "./three.module.min.js";

const BASE = "/lasal/";
const BRAND = { paper: "#F3EEE4", slate: "#303B48", sand: "#A05B47" };
const EX = 1.8;
const SEE = 44;
const HOLD_AT = 315;
const SUN_EL = (27 * Math.PI) / 180;
const LINE_KM = 0.5;
const PX = 1;
const LEVELS = 8;

const LOOPS = {
  home: {
    label: "The La Sal Mountains",
    c: [12, 10],
    r: 43,
    h: 9.5,
    hz: 0.3,
    lap: 480,
    near: 0,
  },
  castleton: {
    label: "Castleton Tower & Castle Valley",
    c: [1.6, -8.6],
    r: 9.5,
    h: 4.3,
    hz: 0.24,
    lap: 260,
    near: 9,
  },
  river: {
    label: "The Colorado River at Big Bend",
    c: [-8.2, -9.6],
    r: 10,
    h: 4.6,
    hz: 0.2,
    lap: 260,
    near: 9,
  },
};

const TOP = [
  "Moab",
  "Mount Tukuhnikivatz",
  "Mount Waas",
  "Castle Valley",
  "Burro Pass",
  "Porcupine Rim",
];

const EXTRA_MARKS = [
  ["Fisher Towers", 38.7249, -109.309],
  ["Delicate Arch", 38.7436, -109.4993],
  ["Slickrock Trail", 38.5822, -109.519],
  ["The Rectory", 38.6583, -109.3695],
  ["Adobe Mesa", 38.64, -109.34],
  ["Big Bend", 38.6486, -109.4797],
];

const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};
const merc = (lat) => Math.asinh(Math.tan((lat * Math.PI) / 180));
const ease = (dt, k) => 1 - Math.exp(-dt * k);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const mix = (a, b, t) => a + (b - a) * t;
const compass = (deg) => {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
};

function loadImage(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

async function loadTerrain() {
  const [meta, enc, places, trail, water, img, wm, wimg] = await Promise.all([
    fetch(BASE + "dem.json").then((r) => r.json()),
    fetch(BASE + "dem-hi.json").then((r) => r.json()),
    fetch(BASE + "places.json").then((r) => r.json()),
    fetch(BASE + "trail.json").then((r) => r.json()),
    fetch(BASE + "water.json").then((r) => r.json()),
    loadImage(BASE + "dem-hi.webp"),
    fetch(BASE + "wide.json").then((r) => r.json()),
    loadImage(BASE + "wide-2048.webp"),
  ]);

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const px = ctx.getImageData(0, 0, w, h).data;
  const metres = new Float32Array(w * h);
  const span = enc.max_m - enc.min_m;
  for (let i = 0; i < w * h; i++) {
    metres[i] = enc.min_m + ((px[i * 4] * 256 + px[i * 4 + 1]) / 65535) * span;
  }

  const W = meta.width_km;
  const H = meta.height_km;
  const elevation = (u, v) => {
    const x = Math.min(Math.max(u, 0), 1) * (w - 1);
    const y = Math.min(Math.max(v, 0), 1) * (h - 1);
    const x0 = Math.min(Math.floor(x), w - 2);
    const y0 = Math.min(Math.floor(y), h - 2);
    const fx = x - x0;
    const fy = y - y0;
    const i = y0 * w + x0;
    return (
      metres[i] * (1 - fx) * (1 - fy) +
      metres[i + 1] * fx * (1 - fy) +
      metres[i + w] * (1 - fx) * fy +
      metres[i + w + 1] * fx * fy
    );
  };
  const yOf = (m) => ((m - meta.min_m) / 1000) * EX;
  const uvOf = (x, z) => [x / W + 0.5, z / H + 0.5];
  const groundY = (x, z) => {
    const [u, v] = uvOf(x, z);
    return yOf(elevation(u, v));
  };
  const world = (u, v, lift = 0) =>
    new THREE.Vector3((u - 0.5) * W, yOf(elevation(u, v)) + lift, (v - 0.5) * H);
  const feet = (m) => Math.round(m * 3.28084);
  const uvOfLatLon = (lat, lon) => [
    (lon - meta.west) / (meta.east - meta.west),
    (merc(meta.north) - merc(lat)) / (merc(meta.north) - merc(meta.south)),
  ];

  // Main mesh (960 segments balances 15 m peak detail with fast boot)
  const sx = 960;
  const sz = Math.round((sx * h) / w);
  const mainGeo = new THREE.PlaneGeometry(W, H, sx, sz);
  mainGeo.rotateX(-Math.PI / 2);
  const posAttr = mainGeo.attributes.position;
  const elevAttr = new Float32Array(posAttr.count);
  for (let i = 0; i < posAttr.count; i++) {
    const m = elevation(posAttr.getX(i) / W + 0.5, posAttr.getZ(i) / H + 0.5);
    elevAttr[i] = m;
    posAttr.setY(i, yOf(m));
  }
  mainGeo.setAttribute("elev", new THREE.BufferAttribute(elevAttr, 1));
  mainGeo.computeVertexNormals();

  // Wide horizon backdrop mesh
  const ww0 = wimg.naturalWidth;
  const wh0 = wimg.naturalHeight;
  const wc = document.createElement("canvas");
  wc.width = ww0;
  wc.height = wh0;
  const wctx = wc.getContext("2d", { willReadFrequently: true });
  wctx.drawImage(wimg, 0, 0);
  const wd = wctx.getImageData(0, 0, ww0, wh0).data;
  const wz = new Float32Array(ww0 * wh0);
  const wsp = wm.max_m - wm.min_m;
  for (let i = 0; i < ww0 * wh0; i++) {
    wz[i] = wm.min_m + ((wd[i * 4] * 256 + wd[i * 4 + 1]) / 65535) * wsp;
  }
  const [u0, v0] = uvOfLatLon(wm.north, wm.west);
  const [u1, v1] = uvOfLatLon(wm.south, wm.east);
  const x0 = (u0 - 0.5) * W;
  const x1 = (u1 - 0.5) * W;
  const z0 = (v0 - 0.5) * H;
  const z1 = (v1 - 0.5) * H;
  const atWide = (fx, fy) => {
    const x = Math.min(Math.max(fx, 0), 1) * (ww0 - 1);
    const y = Math.min(Math.max(fy, 0), 1) * (wh0 - 1);
    const xi = Math.min(Math.floor(x), ww0 - 2);
    const yi = Math.min(Math.floor(y), wh0 - 2);
    const a = x - xi;
    const b = y - yi;
    const i = yi * ww0 + xi;
    return (
      wz[i] * (1 - a) * (1 - b) +
      wz[i + 1] * a * (1 - b) +
      wz[i + ww0] * (1 - a) * b +
      wz[i + ww0 + 1] * a * b
    );
  };

  const bsx = 760;
  const bsz = Math.round((bsx * Math.abs(z1 - z0)) / Math.abs(x1 - x0));
  const bn = (bsx + 1) * (bsz + 1);
  const bpos = new Float32Array(bn * 3);
  const belev = new Float32Array(bn);
  const buv = new Float32Array(bn * 2);
  const bidx = [];
  const inside = (x, z) => Math.abs(x) < W / 2 - 0.7 && Math.abs(z) < H / 2 - 0.7;
  for (let j = 0; j <= bsz; j++) {
    for (let i = 0; i <= bsx; i++) {
      const k = j * (bsx + 1) + i;
      const x = x0 + ((x1 - x0) * i) / bsx;
      const z = z0 + ((z1 - z0) * j) / bsz;
      const m = atWide(i / bsx, j / bsz);
      bpos[k * 3] = x;
      bpos[k * 3 + 1] = yOf(m) - 0.03 * EX;
      bpos[k * 3 + 2] = z;
      belev[k] = m;
      buv[k * 2] = i / bsx;
      buv[k * 2 + 1] = 1 - j / bsz;
    }
  }
  for (let j = 0; j < bsz; j++) {
    for (let i = 0; i < bsx; i++) {
      const a = j * (bsx + 1) + i;
      const b = a + 1;
      const cc = a + bsx + 1;
      const e = cc + 1;
      if (
        inside(bpos[a * 3], bpos[a * 3 + 2]) &&
        inside(bpos[b * 3], bpos[b * 3 + 2]) &&
        inside(bpos[cc * 3], bpos[cc * 3 + 2]) &&
        inside(bpos[e * 3], bpos[e * 3 + 2])
      ) {
        continue;
      }
      bidx.push(a, cc, b, b, cc, e);
    }
  }
  const wideGeo = new THREE.BufferGeometry();
  wideGeo.setAttribute("position", new THREE.BufferAttribute(bpos, 3));
  wideGeo.setAttribute("elev", new THREE.BufferAttribute(belev, 1));
  wideGeo.setAttribute("uv", new THREE.BufferAttribute(buv, 2));
  wideGeo.setIndex(bidx);
  wideGeo.computeVertexNormals();

  return {
    meta,
    places,
    trail,
    water,
    w,
    h,
    metres,
    W,
    H,
    elevation,
    yOf,
    groundY,
    world,
    feet,
    uvOfLatLon,
    mainGeo,
    wide: {
      geometry: wideGeo,
      bounds: { x0, x1, z0, z1 },
      elevation: (x, z) => atWide((x - x0) / (x1 - x0), (z - z0) / (z1 - z0)),
    },
  };
}

function bayer(n) {
  let m = [[0]];
  while (m.length < n) {
    const s = m.length;
    const o = Array.from({ length: s * 2 }, () => new Array(s * 2));
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const v = m[y][x] * 4;
        o[y][x] = v;
        o[y][x + s] = v + 2;
        o[y + s][x] = v + 3;
        o[y + s][x + s] = v + 1;
      }
    }
    m = o;
  }
  const d = new Uint8Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      d[y * n + x] = Math.round(((m[y][x] + 0.5) / (n * n)) * 255);
    }
  }
  return d;
}

const NOISE = /* glsl */ `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm2(vec2 p) { return vnoise(p) * 0.67 + vnoise(p * 2.1 + 7.3) * 0.33; }
  float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; } return s; }
`;

export async function mountDitherOrbit({
  frame,
  pinsEl,
  titleEl,
  navEl,
  capTitle,
  capMeta,
  reducedMotion = false,
  onLoopChange,
}) {
  const T = await loadTerrain();
  const B = T.wide;

  const canvas = document.createElement("canvas");
  canvas.className = "live dither-canvas";
  canvas.setAttribute("aria-hidden", "true");
  frame.insertBefore(canvas, pinsEl || null);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "high-performance",
  });
  const DPR = Math.max(1, Math.round(Math.min(devicePixelRatio || 1, 2)));
  renderer.setPixelRatio(DPR);
  renderer.autoClear = false;

  const SUN = new THREE.Vector3();
  const SUN_DIR = { value: new THREE.Vector2() };
  let sunAz = null;
  function setSun(az) {
    if (sunAz !== null && Math.abs(az - sunAz) < 0.002) return false;
    sunAz = az;
    SUN.set(Math.sin(az) * Math.cos(SUN_EL), Math.sin(SUN_EL), -Math.cos(az) * Math.cos(SUN_EL));
    SUN_DIR.value.set(Math.sin(az), -Math.cos(az));
    return true;
  }
  setSun((245 * Math.PI) / 180);

  const FSQ = new THREE.PlaneGeometry(2, 2);
  const FSV = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const orth = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fsPass = (mat) => {
    const s = new THREE.Scene();
    const m = new THREE.Mesh(FSQ, mat);
    m.frustumCulled = false;
    s.add(m);
    return s;
  };

  function bake(metres, w, h, mpt, ridge, k) {
    const hgt = new THREE.DataTexture(metres, w, h, THREE.RedFormat, THREE.FloatType);
    hgt.minFilter = hgt.magFilter = THREE.NearestFilter;
    hgt.needsUpdate = true;
    const rt = () => {
      const t = new THREE.WebGLRenderTarget(w, h, {
        depthBuffer: false,
        minFilter: THREE.LinearMipmapLinearFilter,
        magFilter: THREE.LinearFilter,
        generateMipmaps: true,
      });
      t.texture.anisotropy = 8;
      return t;
    };
    const a = rt();
    const b = rt();
    const uniforms = {
      hgt: { value: hgt },
      size: { value: new THREE.Vector2(w, h) },
      ex: { value: EX },
      mpt: { value: mpt },
      rs: { value: Math.max(1, 40.8 / mpt) },
      sun: { value: SUN },
      sunDir: SUN_DIR,
      tanEl: { value: Math.tan(SUN_EL) },
    };
    const m1 = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: FSV,
      depthTest: false,
      fragmentShader: /* glsl */ `
        precision highp float; precision highp sampler2D;
        uniform sampler2D hgt; uniform vec2 size, sunDir; uniform float ex, mpt, tanEl, rs;
        float hAt(vec2 p) { p = clamp(p, vec2(0.0), size - 1.001); ivec2 i = ivec2(floor(p)); vec2 f = fract(p);
          float a = texelFetch(hgt, i, 0).r, b = texelFetch(hgt, i + ivec2(1, 0), 0).r, c = texelFetch(hgt, i + ivec2(0, 1), 0).r, d = texelFetch(hgt, i + ivec2(1, 1), 0).r;
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y) * ex; }
        void main() {
          vec2 p = gl_FragCoord.xy - 0.5; float h0 = hAt(p);
          float hx = hAt(p + vec2(1, 0)) - hAt(p - vec2(1, 0)), hz = hAt(p + vec2(0, 1)) - hAt(p - vec2(0, 1));
          vec3 n = normalize(vec3(-hx, 2.0 * mpt, -hz));
          float occ = 0.0;
          for (int a = 0; a < 8; a++) { float t = float(a) * 0.7854 + 0.3; vec2 dir = vec2(cos(t), sin(t)); float mx = 0.0;
            for (int r = 1; r <= 5; r++) { float d = float(r * r) * 1.3 * rs; mx = max(mx, (hAt(p + dir * d) - h0) / (d * mpt)); }
            occ += mx / sqrt(1.0 + mx * mx); }
          gl_FragColor = vec4(1.0, 1.0 - clamp(occ / 8.0 * 1.5, 0.0, 1.0), n.x * 0.5 + 0.5, n.z * 0.5 + 0.5);
        }`,
    });
    const m2 = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: FSV,
      depthTest: false,
      fragmentShader: /* glsl */ `
        precision highp float; precision highp sampler2D;
        uniform sampler2D hgt; uniform vec2 size; uniform vec3 sun; uniform float ex, mpt, rs;
        float hAt(vec2 p) { p = clamp(p, vec2(0.0), size - 1.001); ivec2 i = ivec2(floor(p)); vec2 f = fract(p);
          float a = texelFetch(hgt, i, 0).r, b = texelFetch(hgt, i + ivec2(1, 0), 0).r, c = texelFetch(hgt, i + ivec2(0, 1), 0).r, d = texelFetch(hgt, i + ivec2(1, 1), 0).r;
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y) * ex; }
        void main() {
          vec2 p = gl_FragCoord.xy - 0.5; float h0 = hAt(p), c1 = 0.0, c2 = 0.0, occ = 0.0;
          for (int a = 0; a < 8; a++) { float t = float(a) * 0.7854; vec2 dir = vec2(cos(t), sin(t));
            c1 += h0 - hAt(p + dir * 1.5 * rs); c2 += h0 - hAt(p + dir * 3.5 * rs);
            float mx = 0.0; for (int r = 0; r < 5; r++) { float d = (5.0 + float(r * r) * 3.0) * rs; mx = max(mx, (hAt(p + dir * d) - h0) / (d * mpt)); }
            occ += mx / sqrt(1.0 + mx * mx); }
          c1 /= 12.0 * mpt * rs; c2 /= 28.0 * mpt * rs;
          gl_FragColor = vec4(max(smoothstep(RIDGE, c1), smoothstep(RIDGE, c2) * 0.8), 1.0 - clamp(occ / 8.0 * 1.8, 0.0, 1.0),
            0.0, max(smoothstep(RIDGE, -c1), smoothstep(RIDGE, -c2) * 0.8));
        }`.replaceAll("RIDGE", ridge),
    });
    renderer.setRenderTarget(a);
    renderer.render(fsPass(m1), orth);
    renderer.setRenderTarget(b);
    renderer.render(fsPass(m2), orth);
    renderer.setRenderTarget(null);
    m1.dispose();
    m2.dispose();

    const sw = Math.round(w * k);
    const sh = Math.round(h * k);
    const c = new THREE.WebGLRenderTarget(sw, sh, {
      depthBuffer: false,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: true,
    });
    const m3 = new THREE.ShaderMaterial({
      uniforms: { ...uniforms, outSize: { value: new THREE.Vector2(sw, sh) } },
      vertexShader: FSV,
      depthTest: false,
      fragmentShader: /* glsl */ `
        precision highp float; precision highp sampler2D;
        uniform sampler2D hgt; uniform vec2 size, outSize, sunDir; uniform float ex, mpt, tanEl;
        float hN(vec2 p) { return texelFetch(hgt, ivec2(clamp(p + 0.5, vec2(0.0), size - 1.0)), 0).r * ex; }
        void main() {
          vec2 p = gl_FragCoord.xy / outSize * size - 0.5;
          float h0 = max(max(hN(p + vec2(-0.5, -0.5)), hN(p + vec2(0.5, -0.5))), max(hN(p + vec2(-0.5, 0.5)), hN(p + vec2(0.5, 0.5))));
          float sh = 1.0, s = 1.5;
          for (int i = 0; i < 72; i++) {
            vec2 q = p + sunDir * s; if (q.x < 0.0 || q.y < 0.0 || q.x > size.x - 1.0 || q.y > size.y - 1.0) break;
            float d = h0 + s * mpt * tanEl + 6.0 - hN(q);
            sh = min(sh, 0.5 + 9.0 * d / (s * mpt)); if (sh <= 0.0) break;
            s += 1.0 + s * 0.05;
          }
          gl_FragColor = vec4(clamp(sh, 0.0, 1.0));
        }`,
    });
    const sc = fsPass(m3);
    const shade = () => {
      renderer.setRenderTarget(c);
      renderer.render(sc, orth);
      renderer.setRenderTarget(null);
    };
    return { maps: [a.texture, b.texture, c.texture], shade };
  }

  // Downsample dem-hi to 1024x1146 for fast GPU AO/ridge bake while keeping crisp 15m mesh geometry
  const bw = 1024;
  const bh = Math.round((bw * T.h) / T.w);
  const bakeMetres = new Float32Array(bw * bh);
  for (let j = 0; j < bh; j++) {
    for (let i = 0; i < bw; i++) {
      bakeMetres[j * bw + i] = T.elevation(i / (bw - 1), j / (bh - 1));
    }
  }
  const mapBake = bake(bakeMetres, bw, bh, (T.W * 1000) / (bw - 1), "0.10, 0.26", 0.6);

  const WB = B.bounds;
  const wideKm = [WB.x1 - WB.x0, WB.z1 - WB.z0];
  const ww = 1024;
  const wh = Math.round((ww * wideKm[1]) / wideKm[0]);
  const wideMetres = new Float32Array(ww * wh);
  for (let j = 0; j < wh; j++) {
    for (let i = 0; i < ww; i++) {
      wideMetres[j * ww + i] = B.elevation(
        WB.x0 + (wideKm[0] * i) / (ww - 1),
        WB.z0 + (wideKm[1] * j) / (wh - 1),
      );
    }
  }
  const wideBake = bake(wideMetres, ww, wh, (wideKm[0] * 1000) / (ww - 1), "0.05, 0.15", 0.6);

  // Trail + Colorado River distance field
  const lineTex = (() => {
    const lw = bw;
    const lh = bh;
    const buf = new Uint8Array(lw * lh * 2).fill(255);
    const k = T.W / (lw - 1);
    const m = LINE_KM / k + 1;
    const put = (pts, ch) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i][0] * (lw - 1);
        const ay = pts[i][1] * (lh - 1);
        const bx = pts[i + 1][0] * (lw - 1);
        const by = pts[i + 1][1] * (lh - 1);
        const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - m));
        const x1 = Math.min(lw - 1, Math.ceil(Math.max(ax, bx) + m));
        const y0 = Math.max(0, Math.floor(Math.min(ay, by) - m));
        const y1 = Math.min(lh - 1, Math.ceil(Math.max(ay, by) + m));
        const dx = bx - ax;
        const dy = by - ay;
        const L = dx * dx + dy * dy || 1;
        for (let y = y0; y <= y1; y++) {
          for (let x = x0; x <= x1; x++) {
            const t = Math.min(Math.max(((x - ax) * dx + (y - ay) * dy) / L, 0), 1);
            const v = Math.min(255, ((Math.hypot(x - ax - dx * t, y - ay - dy * t) * k) / LINE_KM) * 255) | 0;
            const j = (y * lw + x) * 2 + ch;
            if (v < buf[j]) buf[j] = v;
          }
        }
      }
    };
    put(T.trail.points, 0);
    put(T.water.river, 1);
    const tx = new THREE.DataTexture(buf, lw, lh, THREE.RGFormat, THREE.UnsignedByteType);
    tx.minFilter = tx.magFilter = THREE.LinearFilter;
    tx.unpackAlignment = 1;
    tx.needsUpdate = true;
    return tx;
  })();

  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 600);
  const scene = new THREE.Scene();
  const air = {
    sun: { value: SUN },
    fogD: { value: 120 },
    vis: { value: 78 },
    dip: { value: 0.1 },
    pixAngle: { value: 0.002 },
    time: { value: 0 },
  };

  function landMaterial({ maps, org, km, tex, wide }) {
    return new THREE.ShaderMaterial({
      defines: wide ? { WIDE: 1 } : {},
      uniforms: {
        ...air,
        bake: { value: maps[0] },
        bake2: { value: maps[1] },
        shade: { value: maps[2] },
        lines: { value: lineTex },
        org: { value: new THREE.Vector2(...org) },
        mapKm: { value: new THREE.Vector2(...km) },
        texSize: { value: new THREE.Vector2(...tex) },
      },
      vertexShader: /* glsl */ `
        attribute float elev; varying vec3 vW; varying float vE;
        void main() { vW = position; vE = elev; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform sampler2D bake, bake2, shade, lines; uniform vec3 sun; uniform vec2 org, mapKm, texSize; uniform float fogD, vis, pixAngle, time;
        varying vec3 vW; varying float vE;
        ${NOISE}
        void main() {
          vec2 uv = (vW.xz - org) / mapKm;
          vec2 tuv = (clamp(uv, 0.0, 1.0) * (texSize - 1.0) + 0.5) / texSize;
          vec4 bk = texture2D(bake, tuv);
          vec3 N; N.xz = bk.ba * 2.0 - 1.0; N.y = sqrt(max(1.0 - dot(N.xz, N.xz), 1e-4));
          float sh = texture2D(shade, tuv).r, ao = bk.g;
          vec4 b2 = texture2D(bake2, tuv);
          float ridge = b2.r, broad = b2.g, gully = b2.a;
          vec2 nc = texture2D(bake, tuv, 3.0).ba * 2.0 - 1.0;
          float facingC = dot(vec3(nc.x, sqrt(max(1.0 - dot(nc, nc), 1e-4)), nc.y), sun) - sun.y;
          float dist = distance(cameraPosition, vW), fp = dist * pixAngle;
          float nA = fbm(vW.xz * 0.55), nB = vnoise(vW.xz * 6.0);
          float e = vE + (nA - 0.5) * 300.0, steep = 1.0 - N.y;

          float cloud = smoothstep(0.42, 0.7, fbm(vW.xz * 0.11 + time * vec2(0.012, 0.004)));
          float facing = dot(N, sun) - sun.y;
          float lit = sh * (1.0 - cloud * 0.5);
          float light = clamp(0.82 + facing * 1.1 + facingC * 1.1, 0.04, 1.3) * mix(0.42, 1.0, lit) * mix(0.66, 1.0, ao) * mix(0.68, 1.0, smoothstep(0.3, 0.9, broad));

          float rib = smoothstep(0.4, 0.62, steep + (nB - 0.5) * 0.1);
          float snow = smoothstep(2830.0, 3030.0, e - N.z * 190.0) * (1.0 - 0.8 * rib);
          float forest = smoothstep(2250.0, 2520.0, e) * (1.0 - smoothstep(2780.0, 2990.0, e)) * smoothstep(0.22, 0.36, fbm2(vW.xz * 0.38) - N.z * 0.3);
          float desert = 1.0 - smoothstep(1950.0, 2400.0, e);
          float alb = mix(0.9, 0.52, forest);
          alb = mix(alb, 1.0, desert * (1.0 - forest));
          alb = mix(alb, 0.72, smoothstep(2800.0, 3000.0, e) * (1.0 - snow));
          alb = mix(alb, 1.14, snow);
          float tone = alb * light * (1.0 - mix(0.3, 0.5, snow) * smoothstep(0.08, 0.5, steep));

          float bedKm = 0.07, bed = step(0.6, fract(vW.y / bedKm + nA * 1.4));
          float hatch = bed * smoothstep(0.22, 0.5, steep) * (1.0 - smoothstep(0.25, 0.5, fp / bedKm)) * (1.0 - snow) * (1.0 - forest);
          tone *= 1.0 - hatch * 0.45;

          float t2 = smoothstep(0.1, 0.84, tone);
          t2 = mix(t2, 0.6 + 0.4 * t2, snow);
          float Ds = min(1.0 - t2, 0.9);
          float red = desert * (1.0 - forest) * smoothstep(0.3, 0.62, t2);
          float Dr = red * (mix(0.24, 0.75, smoothstep(0.04, 0.34, steep)) + hatch * 0.3 + 0.16 * smoothstep(0.5, 0.62, fbm(vW.xz * 1.9 + 3.0)));
          Ds *= 1.0 - red * 0.9;
          float edge = max(ridge * (1.0 - 0.45 * snow), gully * 0.6 * (1.0 - snow));
          Ds = max(Ds, edge * 0.9); Dr *= 1.0 - edge;

          float fog = max(1.0 - exp(-pow(dist / fogD, 1.5)), smoothstep(vis * 0.5, vis, dist));
          #ifdef WIDE
            fog = max(fog, 1.0 - smoothstep(0.0, 8.0, min(min(uv.x, 1.0 - uv.x) * mapKm.x, min(uv.y, 1.0 - uv.y) * mapKm.y)));
          #endif
          Ds = mix(Ds, 0.11, fog); Dr *= 1.0 - fog;
          #ifndef WIDE
            vec2 ln = texture2D(lines, tuv).rg * ${LINE_KM.toFixed(2)};
            float wT = max(0.02, fp * 0.8), wR = max(0.065, fp * 1.0), keep = 1.0 - fog * 0.6;
            float casing = max(1.0 - smoothstep(wT * 2.4, wT * 2.9, ln.r), 1.0 - smoothstep(wR * 1.7, wR * 2.0, ln.g));
            Ds *= 1.0 - casing * keep; Dr *= 1.0 - casing * keep;
            float riverEdge = (1.0 - smoothstep(wR * 1.7, wR * 2.0, ln.g)) * smoothstep(wR * 1.0, wR * 1.25, ln.g);
            Ds = max(Ds, riverEdge * keep);
            Dr = max(Dr, (1.0 - smoothstep(wT * 0.85, wT * 1.15, ln.r)) * keep);
          #endif
          #ifdef WIDE
            gl_FragColor = vec4(Ds, Dr, 0.5, 1.0);
          #else
            gl_FragColor = vec4(Ds, Dr, 0.0, 1.0);
          #endif
        }`,
    });
  }

  scene.add(
    new THREE.Mesh(
      T.mainGeo,
      landMaterial({ maps: mapBake.maps, org: [-T.W / 2, -T.H / 2], km: [T.W, T.H], tex: [bw, bh] }),
    ),
  );
  {
    const wm = new THREE.Mesh(
      B.geometry,
      landMaterial({
        maps: wideBake.maps,
        org: [WB.x0, WB.z0],
        km: wideKm,
        tex: [ww, wh],
        wide: true,
      }),
    );
    wm.frustumCulled = false;
    scene.add(wm);
  }

  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      invProj: { value: camera.projectionMatrixInverse },
      camWorld: { value: camera.matrixWorld },
      time: air.time,
      dip: air.dip,
    },
    vertexShader: FSV,
    depthTest: false,
    depthWrite: false,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform mat4 invProj, camWorld; uniform float time, dip; varying vec2 vUv;
      ${NOISE}
      void main() {
        vec4 v = invProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
        vec3 d = normalize((camWorld * vec4(v.xyz / v.w, 0.0)).xyz);
        float up = d.y + dip;
        vec2 c = d.xz / (max(up, 0.0) + 0.2) * 1.25 + time * vec2(0.011, 0.004);
        float e = up + (fbm(c * 0.9 + 3.0) - 0.5) * 0.05 * smoothstep(-0.01, 0.05, up);
        float Ds = (0.64 + 0.28 * smoothstep(0.0, 0.16, e)) * mix(0.18, 1.0, smoothstep(-0.004, 0.034, e));
        float n = fbm(c) + (fbm(c * 2.9 + 4.0) - 0.5) * 0.3;
        float cl = smoothstep(0.47, 0.66, n) * smoothstep(0.05, 0.12, up);
        Ds = min(Ds * (0.8 + 0.4 * fbm(c * 0.35 + 9.0)), 0.9);
        Ds = mix(Ds, 0.05 + 0.10 * fbm(c * 3.3 + 2.0), cl * 0.93);
        gl_FragColor = vec4(clamp(Ds, 0.0, 1.0), 0.0, 1.0, 1.0);
      }`,
  });
  {
    const sm = new THREE.Mesh(FSQ, skyMat);
    sm.frustumCulled = false;
    sm.renderOrder = -1;
    scene.add(sm);
  }

  const patTex = new THREE.DataTexture(bayer(8), 8, 8, THREE.RedFormat, THREE.UnsignedByteType);
  patTex.minFilter = patTex.magFilter = THREE.NearestFilter;
  patTex.unpackAlignment = 1;
  patTex.needsUpdate = true;

  let lowRT = null;
  let LW = 1;
  let LH = 1;
  let cssW = 1;
  let cssH = 1;

  const postMat = new THREE.ShaderMaterial({
    uniforms: {
      scene: { value: null },
      depth: { value: null },
      nf: { value: new THREE.Vector2(camera.near, camera.far) },
      fogD: air.fogD,
      pat: { value: patTex },
      res: { value: new THREE.Vector2() },
      low: { value: new THREE.Vector2() },
      pxDev: { value: PX * DPR },
      levels: { value: LEVELS },
      box: { value: new THREE.Vector4() },
      feather: { value: 20 },
      paper: { value: rgb(BRAND.paper) },
      slate: { value: rgb(BRAND.slate) },
      sand: { value: rgb(BRAND.sand) },
    },
    vertexShader: FSV,
    depthTest: false,
    fragmentShader: /* glsl */ `
      precision highp float; precision highp sampler2D;
      uniform sampler2D scene, depth, pat; uniform vec2 res, low, nf; uniform vec4 box; uniform float fogD, pxDev, levels, feather; uniform vec3 paper, slate, sand;
      void main() {
        vec2 p = floor(vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / pxDev);
        ivec2 c = ivec2(p.x, low.y - 1.0 - p.y);
        vec4 s = texelFetch(scene, c, 0);
        float th = texelFetch(pat, ivec2(mod(p, 8.0)), 0).r;
        float Ds = s.r, Dr = s.g;
        #define W(o) (1.0 - texelFetch(depth, clamp(c + o, ivec2(0), ivec2(low) - 1), 0).r)
        float w0 = W(ivec2(0));
        if (w0 > 1e-7) {
          float e = max(2.0 * w0 - W(ivec2(1, 0)) - W(ivec2(-1, 0)), 2.0 * w0 - W(ivec2(0, 1)) - W(ivec2(0, -1))) / w0;
          float d = nf.x / w0, line = smoothstep(0.035, 0.08, e * (s.b > 0.25 ? 0.4 : 1.0)) * exp(-pow(d / fogD, 1.5));
          Ds = max(Ds, line * 0.94); Dr *= 1.0 - line;
        }
        if (levels > 0.5 && s.b < 0.5) { Ds = floor(Ds * levels + 0.5) / levels; Dr = floor(Dr * levels + 0.5) / levels; }
        vec2 q = max(max(box.xy - p, p - box.zw), 0.0);
        float veil = 1.0 - smoothstep(0.0, 1.0, length(q / vec2(feather * 1.6, feather)));
        Ds = mix(Ds, max(Ds, 0.94), veil * veil); Dr *= 1.0 - veil;
        vec3 ink = th < Ds ? slate : (th < Ds + Dr ? sand : paper);
        gl_FragColor = vec4(ink, 1.0);
      }`,
  });
  const postScene = fsPass(postMat);

  // Landmarks
  const onTrail = (km) =>
    T.trail.points.reduce((a, b) => (Math.abs(b[3] - km) < Math.abs(a[3] - km) ? b : a));
  const seg = (name) => {
    const g = T.trail.segments.find((x) => x.name === name);
    return (g.km0 + g.km1) / 2;
  };
  const marks = [
    ...T.places.map((p) => ({ name: p.name, u: p.u, v: p.v, m: p.elev_m, ft: p.elev_ft, kind: p.kind })),
    ...[
      ["Geyser Pass", 0],
      ["Hazard County", seg("Hazard County")],
      ["Kokopelli Trail", seg("Kokopelli Trail")],
      ["Upper Porcupine", seg("Upper Porcupine Singletrack")],
      ["Lower Porcupine", seg("Lower Porcupine Singletrack")],
      ["Rim Singletrack", seg("Porcupine Rim Single Track")],
    ].map(([name, km]) => {
      const q = onTrail(km);
      return { name, u: q[0], v: q[1], m: q[2], kind: "trail" };
    }),
    ...EXTRA_MARKS.map(([name, lat, lon]) => {
      const [u, v] = T.uvOfLatLon(lat, lon);
      return { name, u, v, m: T.elevation(u, v), kind: "place" };
    }),
  ];

  const pins = marks
    .map((p, i) => {
      const el = document.createElement("div");
      const rank = TOP.includes(p.name) ? 1 : p.kind === "peak" ? 2 : 3;
      el.className = "pin" + (p.kind === "trail" ? " trail" : "");
      const pole = document.createElement("i");
      pole.className = "pole";
      const tag = document.createElement("span");
      tag.className = "pin-tag";
      tag.textContent = p.name;
      if (rank < 3 && p.kind !== "valley" && p.kind !== "town") {
        const elev = document.createElement("i");
        elev.textContent = (p.ft || T.feet(p.m)).toLocaleString("en-US");
        tag.appendChild(elev);
      }
      el.append(pole, tag);
      pinsEl?.appendChild(el);
      return {
        el,
        pole,
        tag,
        name: p.name,
        pos: T.world(p.u, p.v, 0.03),
        rank,
        i,
        on: false,
        slot: null,
        wide: 0,
        tall: 0,
      };
    })
    .sort((a, b) => a.rank - b.rank || a.i - b.i);

  const inMap = (x, z) => Math.abs(x) < T.W / 2 && Math.abs(z) < T.H / 2;
  const ground = (x, z) => (inMap(x, z) ? T.groundY(x, z) : T.yOf(B.elevation(x, z)));

  function updateTitleVeil() {
    if (!titleEl) return;
    const fr = frame.getBoundingClientRect();
    const r = titleEl.getBoundingClientRect();
    const pad = r.height * 0.2;
    postMat.uniforms.box.value.set(
      (r.left - fr.left + pad) / PX,
      (r.top - fr.top + pad) / PX,
      (r.right - fr.left - pad) / PX,
      (r.bottom - fr.top - pad) / PX,
    );
    postMat.uniforms.feather.value = (r.height * 0.78) / PX;
  }

  function resize() {
    cssW = Math.max(1, Math.round(frame.clientWidth));
    cssH = Math.max(1, Math.round(frame.clientHeight));
    renderer.setSize(cssW, cssH, false);
    LW = Math.ceil(cssW / PX);
    LH = Math.ceil(cssH / PX);
    lowRT?.dispose();
    lowRT = new THREE.WebGLRenderTarget(LW, LH, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      depthTexture: new THREE.DepthTexture(LW, LH),
    });
    const u = postMat.uniforms;
    u.scene.value = lowRT.texture;
    u.depth.value = lowRT.depthTexture;
    u.res.value.set(cssW * DPR, cssH * DPR);
    u.low.value.set(LW, LH);
    u.pxDev.value = PX * DPR;
    u.levels.value = LEVELS;
    updateTitleVeil();
    camera.aspect = LW / LH;
    camera.fov = camera.aspect < 0.8 ? 62 : 40;
    camera.updateProjectionMatrix();
    air.pixAngle.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / LH;
    for (const l of pins) l.wide = 0;
  }

  const Q = new URLSearchParams(location.search);
  const startKey = LOOPS[Q.get("loop")] ? Q.get("loop") : "home";
  const shape = (L) => ({ cx: L.c[0], cz: L.c[1], r: L.r, h: L.h, hz: L.hz, lap: L.lap });
  const O = {
    th: ((Q.has("a") ? Number(Q.get("a")) : HOLD_AT) * Math.PI) / 180,
    om: 0,
    t: 0,
    grab: false,
    orbit: !reducedMotion && Q.get("orbit") !== "0",
    tags: Q.get("tags") !== "0",
    loop: startKey,
    fly: null,
  };
  const cur = shape(LOOPS[startKey]);

  const along = (A, Bq, s, lift) => ({
    cx: mix(A.cx, Bq.cx, s),
    cz: mix(A.cz, Bq.cz, s),
    r: Math.exp(mix(Math.log(A.r), Math.log(Bq.r), s)),
    hz: mix(A.hz, Bq.hz, s),
    lap: mix(A.lap, Bq.lap, s),
    h: mix(A.h, Bq.h, s) + lift * Math.sin(Math.PI * s) ** 2,
  });

  function sortPins(key) {
    const L = LOOPS[key];
    pins.sort(
      L.near
        ? (a, b) =>
            Math.hypot(a.pos.x - L.c[0], a.pos.z - L.c[1]) -
            Math.hypot(b.pos.x - L.c[0], b.pos.z - L.c[1])
        : (a, b) => a.rank - b.rank || a.i - b.i,
    );
  }
  sortPins(startKey);

  function go(key) {
    if (!LOOPS[key]) return;
    if (key === O.loop && !O.fly) return;
    const A = { ...cur };
    const Bq = shape(LOOPS[key]);
    let lift = 0;
    for (let i = 4; i < 45; i++) {
      const s = i / 48;
      const q = along(A, Bq, s, 0);
      const x = q.cx + q.r * Math.sin(O.th);
      const z = q.cz - q.r * Math.cos(O.th);
      lift = Math.max(lift, (ground(x, z) + 1.5 - q.h) / Math.sin(Math.PI * s) ** 2);
    }
    O.fly = { A, B: Bq, t: 0, T: reducedMotion ? 0.01 : 5.5, lift };
    O.loop = key;
    sortPins(key);
    if (capTitle) capTitle.textContent = LOOPS[key].label;
    onLoopChange?.(key);
    requestSingleRender();
  }

  function setOrbit(on) {
    O.orbit = !!on;
    if (!O.orbit) O.om = 0;
    requestSingleRender();
  }

  function setTags(on, redraw = true) {
    O.tags = !!on;
    if (pinsEl) pinsEl.toggleAttribute("data-off", !O.tags);
    if (!O.tags) {
      for (const l of pins) {
        if (l.on) {
          l.on = false;
          l.el.style.opacity = "0";
        }
      }
    } else if (redraw) {
      requestSingleRender();
    }
  }
  setTags(O.tags, false);

  function step(dt) {
    if (O.orbit || O.fly) O.t += dt;
    if (O.fly) {
      const f = O.fly;
      f.t += dt;
      const u = Math.min(f.t / f.T, 1);
      const s = u * u * u * (u * (u * 6 - 15) + 10);
      Object.assign(cur, along(f.A, f.B, s, f.lift));
      if (u >= 1) O.fly = null;
    }
    if (!O.grab) {
      if (O.orbit) {
        O.om += ((2 * Math.PI) / cur.lap - O.om) * ease(dt, 0.9);
      } else {
        O.om *= 1 - ease(dt, 3.2);
        if (Math.abs(O.om) < 1e-4) O.om = 0;
      }
      O.th = wrap(O.th + O.om * dt);
    }
  }

  function placeCamera() {
    air.vis.value = cur.r + SEE;
    air.dip.value = cur.h / air.vis.value;
    const hz = camera.aspect < 0.8 ? cur.hz + 0.04 : cur.hz;
    const pitch =
      -Math.atan((1 - 2 * hz) * Math.tan((camera.fov * Math.PI) / 360)) -
      Math.atan(air.dip.value);
    camera.position.set(cur.cx + cur.r * Math.sin(O.th), cur.h, cur.cz - cur.r * Math.cos(O.th));
    camera.rotation.set(pitch, -(O.th + Math.PI), 0, "YXZ");
    camera.updateMatrixWorld();
  }

  const v3 = new THREE.Vector3();
  const HEIGHTS = [14, 36, 58, 80, 102];
  const PLACES = HEIGHTS.flatMap((h) => [
    { h, side: 1 },
    { h, side: -1 },
  ]);
  const hit = (a, b, g) =>
    a.x0 < b.x1 + g && b.x0 < a.x1 + g && a.y0 < b.y1 + g && b.y0 < a.y1 + g;

  function updateLabels() {
    if (!O.tags || !pinsEl) return;
    const fr = frame.getBoundingClientRect();
    const w = cssW;
    const h = cssH;
    const cam = camera.position;
    const fixed = [titleEl, navEl]
      .filter(Boolean)
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 0)
      .map((r) => ({
        x0: r.left - fr.left - 8,
        x1: r.right - fr.left + 8,
        y0: r.top - fr.top - 8,
        y1: r.bottom - fr.top + 8,
      }));
    const tags = [...fixed];
    const poles = [];
    let shown = 0;
    const cap = LOOPS[O.loop].near && !O.fly ? LOOPS[O.loop].near : w < 640 ? 6 : 12;

    for (const l of pins) {
      if (!l.wide) {
        l.wide = l.tag.offsetWidth;
        l.tall = l.tag.offsetHeight;
      }
      v3.copy(l.pos).project(camera);
      const sx = Math.round(((v3.x + 1) / 2) * w);
      const sy = Math.round(((1 - v3.y) / 2) * h);
      let ok = v3.z < 1 && sx > 6 && sx < w - 6 && sy > 28 && sy < h - 10;
      if (ok) {
        const d = l.pos.distanceTo(cam);
        const n = Math.min(48, Math.max(8, Math.ceil(d / 0.8)));
        const give = l.on ? 0.16 : 0.06;
        for (let i = 1; i < n && ok; i++) {
          const t = i / n;
          if (
            ground(cam.x + (l.pos.x - cam.x) * t, cam.z + (l.pos.z - cam.z) * t) >
            cam.y + (l.pos.y - cam.y) * t + give
          ) {
            ok = false;
          }
        }
      }
      let got = null;
      if (ok && shown < cap) {
        for (const s of l.slot ? [l.slot, ...PLACES.filter((p) => p !== l.slot)] : PLACES) {
          const x0 = s.side > 0 ? sx - 1 : sx + 1 - l.wide;
          const r = { x0, x1: x0 + l.wide, y0: sy - s.h - l.tall, y1: sy - s.h };
          const pole = { x0: sx - 2, x1: sx + 2, y0: sy - s.h, y1: sy - 5 };
          if (r.x0 < 8 || r.x1 > w - 8 || r.y0 < 8) continue;
          if (
            tags.some((o) => hit(r, o, 6)) ||
            poles.some((o) => hit(r, o, 2)) ||
            tags.some((o) => hit(pole, o, 0))
          ) {
            continue;
          }
          got = s;
          shown++;
          tags.push(r);
          poles.push(pole);
          break;
        }
      }
      if (got) {
        l.el.style.transform = `translate(${sx}px, ${sy}px)`;
        if (got !== l.slot) {
          l.slot = got;
          l.pole.style.transform = `scaleY(${got.h / 120})`;
          l.tag.style.transform = `translate(${got.side > 0 ? "-1px" : "calc(1px - 100%)"}, ${-got.h}px)`;
        }
      }
      if (Boolean(got) !== l.on) {
        l.on = Boolean(got);
        l.el.style.opacity = l.on ? "1" : "0";
      }
    }
  }

  let shaded = false;
  let lastMeta = "";
  function render() {
    placeCamera();
    if (setSun(O.th - (70 * Math.PI) / 180) || !shaded) {
      mapBake.shade();
      wideBake.shade();
      shaded = true;
    }
    air.time.value = O.t;
    air.fogD.value = 60 * (1 + cur.h * 0.32);
    renderer.setRenderTarget(lowRT);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(postScene, orth);
    updateLabels();
    const deg = Math.round(((((O.th * 180) / Math.PI) % 360) + 360) % 360);
    const meta = `${String(deg).padStart(3, "0")}° ${compass(deg)} · ${Math.round(cur.r)} km out`;
    if (capMeta && meta !== lastMeta) {
      lastMeta = meta;
      capMeta.textContent = meta;
    }
  }

  // Calm orbital drag on the hero frame (never interferes with nav links or native image drag)
  let drag = null;
  frame.setAttribute("data-live", "");
  frame.addEventListener("dragstart", (e) => e.preventDefault());
  frame.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (e.target instanceof Element && e.target.closest("a, button, label, input")) return;
    e.preventDefault();
    drag = { id: e.pointerId, x: e.clientX, t: performance.now(), v: 0 };
    O.grab = true;
    O.om = 0;
    frame.setAttribute("data-drag", "");
    frame.setPointerCapture?.(e.pointerId);
    ensureLoop();
  });
  frame.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const now = performance.now();
    const d = ((e.clientX - drag.x) / Math.max(cssW, 420)) * 0.9;
    O.th = wrap(O.th + d);
    drag.v = drag.v * 0.65 + (0.35 * d) / Math.max((now - drag.t) / 1000, 0.006);
    drag.x = e.clientX;
    drag.t = now;
  });
  const endDrag = (e) => {
    if (!drag || (e.pointerId !== undefined && e.pointerId !== drag.id)) return;
    O.om = performance.now() - drag.t < 120 ? Math.max(-0.55, Math.min(0.55, drag.v)) : 0;
    drag = null;
    O.grab = false;
    frame.removeAttribute("data-drag");
  };
  frame.addEventListener("pointerup", endDrag);
  frame.addEventListener("pointercancel", endDrag);

  // Lifecycle & visibility
  let visible = true;
  let raf = 0;
  let last = performance.now();

  const io = new IntersectionObserver(
    (entries) => {
      visible = entries[0]?.isIntersecting ?? true;
      if (visible) ensureLoop();
    },
    { threshold: 0.01 },
  );
  io.observe(frame);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && visible) ensureLoop();
  });

  function requestSingleRender() {
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }

  function ensureLoop() {
    if (!raf && visible && !document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }

  function tick(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    step(dt);
    render();
    if (O.orbit || O.fly || O.grab || Math.abs(O.om) > 1e-4) {
      raf = requestAnimationFrame(tick);
    }
  }

  const ro = new ResizeObserver(() => {
    resize();
    render();
  });
  ro.observe(frame);

  await document.fonts.ready;
  resize();
  render();
  canvas.setAttribute("data-on", "");
  if (O.orbit) ensureLoop();

  return {
    go,
    setOrbit,
    setTags,
    refreshVeil: () => {
      updateTitleVeil();
      for (const l of pins) l.wide = 0;
      render();
    },
    state: O,
  };
}
