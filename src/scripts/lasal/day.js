// The La Sal Mountains, live: real elevation data printed in three inks through
// an 8x8 Bayer screen, with a sky, and a day that runs as the page scrolls.
// Draws 1:1 in physical pixels, so no dot is ever resampled.

import * as THREE from "./three.module.min.js";
import { HOURS, FRAMINGS } from "./hours.js";

const EX = 2.3; // vertical exaggeration
const SEE = 44;
const LINE_KM = 0.5;
const SS = 2; // supersampling before the screen, to calm moving edges
const ORBIT = { cx: 12, cz: 9, r: 25, h: 5.4 };

// Printed by scripts/range.mjs when it packs the data.
const NEAR = { w: 1024, h: 1146, min: 1200.89453125, step: 0.5, base: 1194.0078125, west: -109.62, south: 38.36, east: -109.14, north: 38.78, kmW: 41.77690134827271, kmH: 46.599 };
const WIDE = { w: 1024, h: 935, min: 1154.5546875, step: 1, west: -110, south: 38, east: -108.6, north: 39 };

const lerp = (a, b, f) => a + (b - a) * f;
const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};
const merc = (lat) => Math.asinh(Math.tan((lat * Math.PI) / 180));
const ease = (dt, k) => 1 - Math.exp(-dt * k);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const yOf = (m) => ((m - NEAR.base) / 1000) * EX;

async function heights(res, { w, h, min, step }) {
  if (!res.ok) throw new Error(`range data: ${res.status}`);
  const b = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const n = w * h, m = new Float32Array(n), up = new Int32Array(w);
  for (let j = 0, k = 0; j < h; j++) {
    let run = 0;
    for (let i = 0; i < w; i++, k++) {
      const z = b[k] | (b[n + k] << 8);
      run += z & 1 ? -((z + 1) >> 1) : z >> 1;
      m[k] = min + (up[i] += run) * step;
    }
  }
  return m;
}

const sampler = (m, w, h) => (u, v) => {
  const x = Math.min(Math.max(u, 0), 1) * (w - 1), y = Math.min(Math.max(v, 0), 1) * (h - 1);
  const x0 = Math.min(Math.floor(x), w - 2), y0 = Math.min(Math.floor(y), h - 2);
  const fx = x - x0, fy = y - y0, i = y0 * w + x0;
  return m[i] * (1 - fx) * (1 - fy) + m[i + 1] * fx * (1 - fy) + m[i + w] * (1 - fx) * fy + m[i + w + 1] * fx * fy;
};

// A grid of land over the box x0..x1, z0..z1 (km), leaving out squares `skip` says are covered.
function land({ x0, x1, z0, z1 }, sx, sz, elevation, lift = 0, skip) {
  const pos = new Float32Array((sx + 1) * (sz + 1) * 3), elev = new Float32Array((sx + 1) * (sz + 1));
  for (let j = 0, k = 0; j <= sz; j++) for (let i = 0; i <= sx; i++, k++) {
    const m = elevation(i / sx, j / sz);
    pos[k * 3] = lerp(x0, x1, i / sx); pos[k * 3 + 1] = yOf(m) + lift; pos[k * 3 + 2] = lerp(z0, z1, j / sz);
    elev[k] = m;
  }
  const idx = new Uint32Array(sx * sz * 6), W = sx + 1;
  let n = 0;
  for (let j = 0; j < sz; j++) for (let i = 0; i < sx; i++) {
    const a = j * W + i;
    if (skip && [a, a + 1, a + W, a + W + 1].every((k) => skip(pos[k * 3], pos[k * 3 + 2]))) continue;
    idx[n++] = a; idx[n++] = a + W; idx[n++] = a + 1; idx[n++] = a + 1; idx[n++] = a + W; idx[n++] = a + W + 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("elev", new THREE.BufferAttribute(elev, 1));
  g.setIndex(new THREE.BufferAttribute(idx.slice(0, n), 1));
  return g;
}

async function loadTerrain(files) {
  const [near, wide, lines] = await files;
  const [mn, mw, pts] = await Promise.all([heights(near, NEAR), heights(wide, WIDE), lines.json()]);
  const W = NEAR.kmW, H = NEAR.kmH;
  const x = (lon) => ((lon - NEAR.west) / (NEAR.east - NEAR.west) - 0.5) * W;
  const z = (lat) => ((merc(NEAR.north) - merc(lat)) / (merc(NEAR.north) - merc(NEAR.south)) - 0.5) * H;
  const box = { x0: -W / 2, x1: W / 2, z0: -H / 2, z1: H / 2 };
  const wideBox = { x0: x(WIDE.west), x1: x(WIDE.east), z0: z(WIDE.north), z1: z(WIDE.south) };
  const covered = (a, b) => Math.abs(a) < W / 2 - 0.7 && Math.abs(b) < H / 2 - 0.7;
  return {
    W, H, mn, mw, pts, wideBox,
    near: land(box, 768, Math.round((768 * NEAR.h) / NEAR.w), sampler(mn, NEAR.w, NEAR.h)),
    wide: land(wideBox, 720, Math.round((720 * (wideBox.z1 - wideBox.z0)) / (wideBox.x1 - wideBox.x0)), sampler(mw, WIDE.w, WIDE.h), -0.03 * EX, covered),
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

// frame: the element to draw in. files: fetchRange(). progress: where the page
// stands in the day, 0 to HOURS.length - 1. words: boxes to keep stars out of.
// onLive(true) when the drawing is up, onLive(false) if the browser takes it away.
// tone: print flat tints instead of dots, for the still pictures.
export async function mountRange({ frame, files, progress, words, onLive, reducedMotion = false, tone = false }) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "high-performance",
    failIfMajorPerformanceCaveat: true,
  });
  renderer.setPixelRatio(1);
  renderer.autoClear = false;

  const T = await loadTerrain(files);
  frame.append(canvas);

  const SUN = new THREE.Vector3();
  const SUN_DIR = { value: new THREE.Vector2() };
  const TAN_EL = { value: 0.5 };
  let sunAz = null, sunEl = null;
  function setSun(az, el) {
    if (sunAz !== null && Math.abs(az - sunAz) < 0.003 && Math.abs(el - sunEl) < 0.002) return false;
    sunAz = az; sunEl = el;
    SUN.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    SUN_DIR.value.set(Math.sin(az), -Math.cos(az));
    TAN_EL.value = Math.tan(el);
    return true;
  }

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
      tanEl: TAN_EL,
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
  const mapBake = bake(T.mn, NEAR.w, NEAR.h, (T.W * 1000) / (NEAR.w - 1), "0.10, 0.26", 0.6);
  const WB = T.wideBox;
  const wideKm = [WB.x1 - WB.x0, WB.z1 - WB.z0];
  const wideBake = bake(T.mw, WIDE.w, WIDE.h, (wideKm[0] * 1000) / (WIDE.w - 1), "0.05, 0.15", 0.6);

  // Trail + Colorado River distance field
  const lineTex = (() => {
    const lw = NEAR.w;
    const lh = NEAR.h;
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
    put(T.pts.trail, 0);
    put(T.pts.river, 1);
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

          float bedKm = 0.07, bed = smoothstep(0.54, 0.66, fract(vW.y / bedKm + nA * 1.4));
          float hatch = bed * smoothstep(0.22, 0.5, steep) * (1.0 - smoothstep(0.2, 0.45, fp / bedKm)) * (1.0 - snow) * (1.0 - forest);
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
    new THREE.Mesh(T.near, landMaterial({ maps: mapBake.maps, org: [-T.W / 2, -T.H / 2], km: [T.W, T.H], tex: [NEAR.w, NEAR.h] })),
    new THREE.Mesh(T.wide, landMaterial({ maps: wideBake.maps, org: [WB.x0, WB.z0], km: wideKm, tex: [WIDE.w, WIDE.h], wide: true })),
  );
  for (const m of scene.children) m.frustumCulled = false;


  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      invProj: { value: camera.projectionMatrixInverse },
      camWorld: { value: camera.matrixWorld },
      time: air.time,
      dip: air.dip,
      px: air.pixAngle,
      starO: { value: 0 },
      cloudO: { value: 1 },
      skyH: { value: 0.3 },
    },
    vertexShader: FSV,
    depthTest: false,
    depthWrite: false,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform mat4 invProj, camWorld; uniform float time, dip, px, starO, cloudO, skyH; varying vec2 vUv;
      ${NOISE}
      void main() {
        vec4 v = invProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
        vec3 d = normalize((camWorld * vec4(v.xyz / v.w, 0.0)).xyz);
        float up = d.y + dip;
        float top = smoothstep(0.0, skyH, up + (fbm(d.xz * 2.2 + 3.0) - 0.5) * 0.03);
        vec2 c = d.xz / (max(up, 0.0) + 0.16) * vec2(0.8, 0.8) + time * vec2(0.007, 0.003);
        float n = fbm(c) + (fbm(c * 2.9 + 4.0) - 0.5) * 0.34;
        float cl = smoothstep(0.5, 0.72, n) * smoothstep(0.015, 0.06, up) * (1.0 - smoothstep(0.10, 0.2, up)) * cloudO;
        vec2 a = vec2(atan(d.x, d.z) * 46.0, up * 46.0); vec2 ci = floor(a), cf = fract(a) - 0.5;
        float hs = hash(ci); vec2 off = (vec2(hash(ci + 7.1), hash(ci + 3.7)) - 0.5) * 0.7;
        float rad = (0.7 + 1.0 * fract(hs * 57.0)) * px * 46.0;
        float st = hs > 0.86 ? (1.0 - smoothstep(rad * 0.8, rad * 1.3, length(cf - off))) * smoothstep(0.03, 0.08, up) : 0.0;
        gl_FragColor = vec4(top, cl, 1.0, st * starO);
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
  let devW = 1;
  let devH = 1;
  let pxDev = 2;
  let framing = FRAMINGS[0];

  const postMat = new THREE.ShaderMaterial({
    defines: tone ? { TONE: 1 } : {},
    uniforms: {
      scene: { value: null },
      depth: { value: null },
      nf: { value: new THREE.Vector2(camera.near, camera.far) },
      fogD: air.fogD,
      pat: { value: patTex },
      res: { value: new THREE.Vector2() },
      low: { value: new THREE.Vector2() },
      pxDev: { value: 2 },
      words: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) },
      paper: { value: new THREE.Vector3() },
      slate: { value: new THREE.Vector3() },
      sand: { value: new THREE.Vector3() },
      top: { value: new THREE.Vector3() },
      low2: { value: new THREE.Vector3() },
      cloud: { value: new THREE.Vector3() },
    },
    vertexShader: FSV,
    depthTest: false,
    fragmentShader: /* glsl */ `
      precision highp float; precision highp sampler2D;
      uniform sampler2D scene, depth, pat; uniform vec2 res, low, nf; uniform vec4 words[4]; uniform float fogD, pxDev; uniform vec3 paper, slate, sand, top, low2, cloud;
      void main() {
        // Exact integer dot grid in 1:1 physical screen pixels (anchored top-left)
        vec2 p = floor(vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / pxDev);
        ivec2 hiMax = ivec2(low) * ${SS} - 1;
        ivec2 c0 = clamp(ivec2(int(p.x), int(low.y) - 1 - int(p.y)) * ${SS}, ivec2(0), hiMax - 1);
        // 2x2 box average of supersampled plates before 1-bit Bayer thresholding:
        // keeps razor-sharp 3-ink dots while eliminating sub-pixel foreground twinkle.
        vec4 s00 = texelFetch(scene, c0, 0);
        vec4 s10 = texelFetch(scene, c0 + ivec2(1, 0), 0);
        vec4 s01 = texelFetch(scene, c0 + ivec2(0, 1), 0);
        vec4 s11 = texelFetch(scene, c0 + ivec2(1, 1), 0);
        vec4 s = 0.25 * (s00 + s10 + s01 + s11);
        float th = texelFetch(pat, ivec2(mod(p, 8.0)), 0).r;
        float Ds = s.r, Dr = s.g;
        #define W(o) (1.0 - texelFetch(depth, clamp(c0 + o, ivec2(0), hiMax), 0).r)
        float w0 = 0.25 * (W(ivec2(0, 0)) + W(ivec2(1, 0)) + W(ivec2(0, 1)) + W(ivec2(1, 1)));
        if (w0 > 1e-7) {
          float wxP = 0.5 * (W(ivec2(2, 0)) + W(ivec2(2, 1)));
          float wxN = 0.5 * (W(ivec2(-1, 0)) + W(ivec2(-1, 1)));
          float wyP = 0.5 * (W(ivec2(0, 2)) + W(ivec2(1, 2)));
          float wyN = 0.5 * (W(ivec2(0, -1)) + W(ivec2(1, -1)));
          float e = max(2.0 * w0 - wxP - wxN, 2.0 * w0 - wyP - wyN) / w0;
          float d = nf.x / w0, line = smoothstep(0.04, 0.095, e * (s.b > 0.25 ? 0.4 : 1.0)) * exp(-pow(d / fogD, 1.5));
          Ds = max(Ds, line * 0.92); Dr *= 1.0 - line;
        }
        vec3 ink = th < Ds ? slate : (th < Ds + Dr ? sand : paper);
        if (s.b > 0.75) {
          for (int i = 0; i < 4; i++) if (p.x > words[i].x && p.y > words[i].y && p.x < words[i].z && p.y < words[i].w) s.a = 0.0;
          ink = s.a > 0.42 ? cloud : (th < s.g ? cloud : (th < s.g + (1.0 - s.g) * s.r ? top : low2));
        }
        #ifdef TONE
          float Kr = min(Dr, 1.0 - Ds);
          ink = slate * Ds + sand * Kr + paper * (1.0 - Ds - Kr);
          if (s.b > 0.75) ink = s.a > 0.42 ? cloud : mix(mix(low2, top, s.r), cloud, s.g);
        #endif
        gl_FragColor = vec4(ink, 1.0);
      }`,
  });
  const postScene = fsPass(postMat);
  function resize() {
    const fr = frame.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    cssW = Math.max(1, fr.width);
    const dev = (v) => Math.max(1, Number.isInteger(dpr) ? Math.ceil(v) * dpr : Math.ceil(v * dpr));
    const w = dev(fr.width), h = dev(fr.height);
    framing = FRAMINGS.find((f) => matchMedia(f.media).matches);
    camera.fov = framing.fov;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (w === devW && h === devH && lowRT) return;
    devW = w;
    devH = h;
    // whole physical pixels to a dot: 2 on a 2x screen, 3 on 3x
    pxDev = Math.max(1, Math.round(dpr));
    renderer.setSize(devW, devH, false);
    canvas.style.width = `${devW / dpr}px`;
    canvas.style.height = `${devH / dpr}px`;
    LW = Math.ceil(devW / pxDev);
    LH = Math.ceil(devH / pxDev);
    lowRT?.depthTexture.dispose();
    lowRT?.dispose();
    lowRT = new THREE.WebGLRenderTarget(LW * SS, LH * SS, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      depthTexture: new THREE.DepthTexture(LW * SS, LH * SS),
    });
    const u = postMat.uniforms;
    u.scene.value = lowRT.texture;
    u.depth.value = lowRT.depthTexture;
    u.res.value.set(devW, devH);
    u.low.value.set(LW, LH);
    u.pxDev.value = pxDev;
    air.pixAngle.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / LH;
  }

  const keys = ["paper", "slate", "sand", "top", "low", "cloud"];
  const cols = HOURS.map((h) => Object.fromEntries(keys.map((k) => [k, rgb(h[k])])));
  const now = { p: null, th: 0, az: 0, el: 0 };
  let t = 0; // seconds of drift
  let look = 0; // how far the visitor has turned the view
  let spin = 0;
  let drag = null;

  function step(dt) {
    if (!reducedMotion) t += dt;
    const want = Math.min(Math.max(progress(), 0), HOURS.length - 1);
    now.p = now.p === null || reducedMotion ? want : now.p + (want - now.p) * ease(dt, 5);
    if (Math.abs(want - now.p) < 5e-4) now.p = want;
    if (!drag) {
      spin *= 1 - ease(dt, 2.6);
      look = wrap(look + spin * dt);
      if (Math.abs(spin) < 1e-4) spin = 0;
    }
    const i = Math.min(Math.floor(now.p), HOURS.length - 2), f = now.p - i, a = HOURS[i], b = HOURS[i + 1];
    const s = f * f * (3 - 2 * f), rad = Math.PI / 180;
    now.th = lerp(a.th, b.th, s) * rad + look + Math.sin(t / 38) * 0.03;
    now.az = lerp(a.az, b.az, s) * rad;
    now.el = lerp(a.el, b.el, s) * rad;
    const u = postMat.uniforms;
    for (const k of keys) u[k === "low" ? "low2" : k].value.lerpVectors(cols[i][k], cols[i + 1][k], s);
    skyMat.uniforms.starO.value = lerp(a.stars, b.stars, s);
    skyMat.uniforms.cloudO.value = lerp(a.clouds, b.clouds, s);
    skyMat.uniforms.skyH.value = lerp(a.skyH, b.skyH, s);
    const k = devW / cssW / pxDev, ws = words();
    for (let j = 0; j < 4; j++) {
      const w = ws[j];
      u.words.value[j].set(w ? (w.left - 14) * k : 0, w ? (w.top - 12) * k : 0, w ? (w.right + 14) * k : 0, w ? (w.bottom + 12) * k : 0);
    }
  }

  function placeCamera() {
    air.vis.value = ORBIT.r + SEE;
    air.dip.value = ORBIT.h / air.vis.value;
    const pitch = -Math.atan((1 - 2 * framing.hz) * Math.tan((camera.fov * Math.PI) / 360)) - Math.atan(air.dip.value);
    camera.position.set(ORBIT.cx + ORBIT.r * Math.sin(now.th), ORBIT.h, ORBIT.cz - ORBIT.r * Math.cos(now.th));
    camera.rotation.set(pitch, -(now.th + Math.PI), 0, "YXZ");
    camera.updateMatrixWorld();
  }

  function render() {
    placeCamera();
    if (setSun(now.az, now.el)) {
      mapBake.shade();
      wideBake.shade();
    }
    air.time.value = t;
    air.fogD.value = 60 * (1 + ORBIT.h * 0.32);
    renderer.setRenderTarget(lowRT);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(postScene, orth);
  }

  let raf = 0;
  let last = 0;
  let lost = false;
  const wake = () => {
    if (raf || lost || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  function tick(time) {
    raf = 0;
    if (lost || document.hidden) return;
    const dt = Math.min(Math.max(time - last, 0) / 1000, 0.05);
    last = time;
    step(dt);
    render();
    if (!reducedMotion || drag || spin) raf = requestAnimationFrame(tick);
  }

  // A mouse can turn the view; a finger always scrolls.
  frame.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    e.preventDefault();
    drag = { id: e.pointerId, x: e.clientX, t: performance.now(), v: 0 };
    spin = 0;
    frame.setAttribute("data-drag", "");
    frame.setPointerCapture(e.pointerId);
    wake();
  });
  frame.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const at = performance.now(), d = ((e.clientX - drag.x) / Math.max(cssW, 420)) * 0.9;
    look = wrap(look + d);
    drag.v = drag.v * 0.65 + (0.35 * d) / Math.max((at - drag.t) / 1000, 0.006);
    drag.x = e.clientX;
    drag.t = at;
  });
  const drop = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    spin = !reducedMotion && performance.now() - drag.t < 120 ? Math.max(-0.55, Math.min(0.55, drag.v)) : 0;
    drag = null;
    frame.removeAttribute("data-drag");
  };
  frame.addEventListener("pointerup", drop);
  frame.addEventListener("pointercancel", drop);

  const redraw = () => {
    if (lost) return;
    resize();
    step(0);
    render();
  };
  redraw();
  if (renderer.getContext().isContextLost()) throw new Error("WebGL context lost");
  frame.setAttribute("data-live", "");
  onLive(true);
  new ResizeObserver(redraw).observe(frame);
  for (const f of FRAMINGS) matchMedia(f.media).addEventListener("change", redraw);
  addEventListener("scroll", wake, { passive: true });
  document.addEventListener("visibilitychange", wake);
  canvas.addEventListener("webglcontextlost", () => {
    lost = true;
    frame.removeAttribute("data-live");
    onLive(false);
  });
  wake();
}
