// Live 3D La Sal Mountains woodblock world, ported from lasalinstitute.org
// (woodblock-gl) for noahairmet.com. One shared CDLOD Three.js renderer and
// terrain dataset serves both the hero's La Sal views (Arches at alpenglow,
// Sand Flats at night) and the closing night viewport at the foot of the page.
//
// Click and drag on either live viewport to look around the 3D range; release
// holds your vantage briefly before gently drifting back (double-click resets).

import * as THREE from "./three.module.min.js";

const BASE = "/lasal/";
const EX = 2;
const G = 64;
const PXT = 2.5;
const TILT = 0.12;
const YAW_MAX = 0.42;
const PITCH_MIN = -0.09;
const PITCH_MAX = 0.13;

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const U = (v) => ({ value: v });
const lerp = (a, b, f) => a + (b - a) * f;
const clamp = (x, a, b) => Math.min(Math.max(x, a), b);
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const merc = (lat) => Math.asinh(Math.tan((lat * Math.PI) / 180));
const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

const loadImage = (src) =>
  new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });

const dataTex = (src) => {
  const t = new THREE.TextureLoader().load(src);
  t.colorSpace = THREE.NoColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 8;
  return t;
};

const PRINTS = {
  alpenglow: {
    sun: [252, 9],
    lit: 0.04,
    half: 0.01,
    paper: "#F8E4D4",
    bench: 0.36,
    sky: ["#9CA0BC", "#F3DCCF", "#F5BCA6", "#D1AEAE"],
    band: "#7E86AC",
    flat: ["#F7CDB7", "#E9B3A2", "#F1B48D", "#E6996A", "#65566E"],
    steep: ["#E99E85", "#CC8276", "#D26840", "#BE5632", "#443140"],
    shade: ["#9A9AC0", "#7C7CA6", "#675A8A", "#463454", "#271E30"],
    wood: ["#8A6C86", "#523A56"],
    snow: "#FFF1E4",
    snowShade: "#BABCDB",
    mist: "#F5C4B2",
    mistO: 0.32,
    deep: "#241B2B",
    deepO: 0.3,
    key: ["#8E6A7C", "#74506A", "#623848", "#48283A", "#26192A"],
    river: "#7F9FA0",
    stars: 0,
    cut: [0, 0, 1, 0],
  },
  night: {
    sun: [162, 33],
    lit: 0.07,
    half: 0.02,
    paper: "#3A5378",
    bench: 0.12,
    sky: ["#0D1830", "#162645", "#22375C", "#3D577C"],
    band: "#081022",
    flat: ["#6C86B0", "#506A96", "#4A628E", "#3E5280", "#222A48"],
    steep: ["#4A628C", "#384E78", "#2E3F68", "#28345A", "#161B33"],
    shade: ["#22345A", "#182646", "#141C38", "#0F142A", "#0C0E1C"],
    wood: ["#1B2A4C", "#0E1830"],
    snow: "#CFDBEB",
    snowShade: "#7E93B9",
    mist: "#4A6590",
    mistO: 0.25,
    deep: "#080A14",
    deepO: 0.3,
    key: ["#1A2743", "#131C33", "#0E1426", "#0A0E1C", "#05060C"],
    river: "#5C7CA6",
    stars: 1,
    cut: [0, 0, 0, 1],
  },
};

const STANDS = {
  arches: {
    hour: "alpenglow",
    eye: [0.06, 0.35, 100],
    look: [0.67, 0.68, 2450],
    fov: 40,
    depth: [2.5, 5, 9, 26],
    foot: [0.06, 0.35, 3.9, 1240],
    tall: { foot: [0.06, 0.35, 1.7, 1240], tilt: 0.08 },
  },
  night: {
    hour: "night",
    eye: [0.33, 0.42, 300],
    look: [0.8, 0.66, 2850],
    fov: 34,
    depth: [1.5, 3, 6, 18],
    foot: [0.33, 0.42, 4.2, 1640],
  },
};

const sunVec = ([az, alt]) => {
  const a = (az * Math.PI) / 180;
  const e = (alt * Math.PI) / 180;
  return V3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
};

const NOISE = /* glsl */ `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { return vnoise(p) * 0.55 + vnoise(p * 2.13 + 3.7) * 0.30 + vnoise(p * 4.31 + 9.1) * 0.15; }
  float aa(float th, float v) { float w = fwidth(v) * 0.7 + 1e-6; return smoothstep(th - w, th + w, v); }
`;

const LAND_VERT = /* glsl */ `
  attribute vec4 aNode;
  uniform sampler2D tH; uniform vec2 uTexSize, uOrg, uCell, uMaxCell; uniform vec3 uCamPos; uniform float uRange0, uMinM, uEX, uSink;
  varying vec3 vW;
  float Hm(vec2 c, float lod) { return textureLod(tH, (c + 0.5) / uTexSize, lod).r; }
  vec3 world(vec2 c, float lod) { return vec3(uOrg.x + c.x * uCell.x, (Hm(c, lod) - uMinM) * 0.001 * uEX - uSink, uOrg.y + c.y * uCell.y); }
  void main() {
    float L = aNode.w, s = aNode.z; vec2 g = position.xy;
    vec3 w0 = world(min(aNode.xy + g * s, uMaxCell), L);
    float r = uRange0 * exp2(L), k = clamp((distance(w0, uCamPos) - 0.70 * r) / (0.24 * r), 0.0, 1.0);
    vec2 odd = fract(g * 0.5) * 2.0;
    vW = world(min(aNode.xy + (g - odd * k) * s, uMaxCell), L + k);
    gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
  }`;

const LAND_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D tH, tLight, tMore, tRiver, tTrail;
  uniform vec2 uTexSize, uOrg, uCell, uMaxCell, uRes, uMainHalf, uSlope, uLit;
  uniform float uMott, uFarGen, uCap, uDab, uIsle, uTrail, uStrata, uLineW, uBed, uDpr, uFlute, uGap, uRill, uBench, uWood, uMinM, uEX, uPix, uGen, uLodBias, uBroad, uSnowLine, uMtn, uMistO, uDeepO, uRiverR;
  uniform vec3 uCamPos, uSun, uFlat[5], uSteep[5], uShade[5], uKey[5], uWoodFar, uWoodNear, uSnow, uSnowShade, uMist, uDeep, uRiver, uPaper;
  uniform vec4 uCut, uDepth, uFoot; uniform float uFootR;
  varying vec3 vW;
  ${NOISE}
  float Hm(vec2 c, float lod) { return textureLod(tH, (c + 0.5) / uTexSize, lod).r; }
  vec2 grad(vec2 c, float lod) { float e = exp2(lod);
    return vec2(Hm(c + vec2(e, 0.0), lod) - Hm(c - vec2(e, 0.0), lod), Hm(c + vec2(0.0, e), lod) - Hm(c - vec2(0.0, e), lod)) / (2.0 * e * uCell * 1000.0); }
  vec3 P(vec3 a[5], float t) { t = clamp(t, 0.0, 4.0); int i = int(min(floor(t), 3.0)); return mix(a[i], a[i + 1], t - float(i)); }
  float hair(float th, float v, float px) { float w = fwidth(v) * uDpr + 1e-6; return 1.0 - smoothstep(px * 0.5, px * 0.5 + 0.7, abs(v - th) / w); }

  void main() {
    vec2 c = (vW.xz - uOrg) / uCell;
    #ifdef WIDE
      vec2 inMain = uMainHalf - abs(vW.xz); if (min(inMain.x, inMain.y) > 0.25) discard;
    #endif
    float dist = distance(vW, uCamPos);
    float lod = max(log2(dist * uPix / uCell.x) + uLodBias + uFarGen * smoothstep(7.0, 22.0, dist), uGen);
    vec2 xz = vW.xz;
    float hC = Hm(c, lod);
    vec2 g = grad(c, lod);
    float slope = length(g);
    float hollow = Hm(c, max(lod + 2.0, 3.0)) - hC;

    float w1 = fbm(xz * 0.55) - 0.5, w2 = vnoise(xz * 3.1 + 7.0) - 0.5, w3 = vnoise(xz * 11.0 + 3.0) - 0.5;
    float mtnE = hC + 150.0 * g.y / max(slope, 0.05) * clamp(slope / 0.3, 0.0, 1.0) + 160.0 * w1;
    float mtn = aa(uMtn, mtnE);
    vec2 gB = grad(c, max(lod + 1.0, uBroad));
    float slope2 = length(grad(c, lod + 1.4));
    float ledge = smoothstep(0.05, 0.22, slope - slope2);
    float sect = floor(atan(gB.y, gB.x) * 0.95 + 2.5 * w1 + 0.5);
    float bs = (hC + 48.0 * sin(hC * 0.0113) + 30.0 * sin(hC * 0.0041 + 1.0) + 34.0 * w1 + 16.0 * w2 + 7.0 * w3) / uBed + 0.61 * hash(vec2(sect, 2.0)), bi = floor(bs), bf = fract(bs);
    float along = vnoise(xz * 1.7 + bi * 3.1 + sect * 5.3);
    float bw = (0.12 + 0.34 * hash(vec2(bi, 3.0))) * (0.3 + 1.5 * along), hard = (hash(vec2(bi, 1.0)) < 0.5 ? 1.0 : 0.0) * aa(0.34, along);
    float rag = bw * 0.55 * smoothstep(0.45, 0.8, vnoise(xz * 9.0 + bi));
    float bedE = fwidth(bs) * 0.7 + 1e-5, inHard = hard * smoothstep(rag, rag + bedE, bf) * (1.0 - smoothstep(bw, bw + bedE, bf));
    float strat = 1.0 - 1.6 * uStrata * inHard * ledge * (1.0 - max(mtn, smoothstep(0.5, 1.2, fwidth(bs))));
    float thA = uSlope.x * (1.0 + 0.3 * w1 + 0.12 * w2), thB = mix(uSlope.y, uSlope.y * 1.45, mtn) * (1.0 + 0.14 * w1 + 0.08 * w2);
    float sA = aa(thA, slope), sB = max(aa(thB, slope) * aa(thB * uIsle, slope2), aa(thB * strat, slope) * aa(thB * 0.8, slope2));
    float rill = aa(uRill * (1.0 + 0.5 * w2), hollow / (20.0 * exp2(max(lod, 0.5)))) * sA * (1.0 - sB) * aa(thA * 1.3, slope2);

    vec3 nF = normalize(vec3(-g.x, 1.0, -g.y)), nB = normalize(vec3(-gB.x, 1.0, -gB.y));
    vec3 n = normalize(mix(nB, nF, 0.06 + 0.62 * smoothstep(0.55, 1.0, slope)));
    vec2 uvB = (c + 0.5) / uTexSize;
    vec3 light = texture2D(tLight, uvB).rgb;
    #ifdef WIDE
      vec4 marg = vec4(light, light.g); float rel = clamp(0.5 - (Hm(c, 5.0) - hC) / 500.0, 0.0, 1.0);
    #else
      vec3 more = texture2D(tMore, uvB).rgb; vec4 marg = vec4(light, more.r);
      float rel = mix(more.g, more.b, smoothstep(5.0, 18.0, dist));
    #endif
    float L0 = uSun.y - dot(n, uSun), wob = 0.016 * w1 + 0.010 * w2;
    float sC = smoothstep(0.5, 1.0, slope);
    float fS = max(L0 - mix(uLit.x, uSun.y - 0.07, sC), (dot(marg, uCut) - 0.5) * 1.2) + wob;
    float shade = aa(0.0, fS);
    float halfT = aa(0.0, L0 - mix(uLit.y, uSun.y - 0.42, sC) + wob);

    float td = mix(3.0, 2.0, smoothstep(uDepth.z, uDepth.w, dist));
    td = mix(td, 1.0, smoothstep(uDepth.w, uDepth.w * 3.2, dist));
    float tm = mix(1.25, 0.0, smoothstep(uMtn + 150.0, 3450.0, hC));
    float t = mix(td, min(td, tm), mtn);
    float under = (1.0 - aa(uFoot.z, distance(vW.xz, uFoot.xy) + 0.25 * w1)) * aa(uFoot.w + 30.0 * w2, hC) * (1.0 - smoothstep(uFootR, uFootR * 1.3, dist)) * step(0.01, uFoot.z);
    float model = under * (1.0 - smoothstep(1.3, 1.8, uFoot.z));
    t = mix(t, 4.0, under);

    vec3 flat_ = P(uFlat, t), steep = P(uSteep, t), shadeInk = P(uShade, t);
    vec3 bench = mix(flat_, uPaper, uBench * (1.0 - under) * (1.0 - smoothstep(uDepth.w, uDepth.w * 2.5, dist))), deepInk = steep * mix(vec3(1.0), steep, 0.6);
    vec3 shd = mix(shadeInk, shadeInk * mix(vec3(1.0), shadeInk, 0.5), sB);
    #ifdef WIDE
      float relN = rel;
    #else
      float relN = more.g;
    #endif
    float cap = aa(0.66 + 0.12 * w2, relN) * (1.0 - sA) * (1.0 - mtn) * uCap;
    float dab = aa(0.53, fbm(vW.xz * vec2(0.45, 1.5) + 13.0)) * (1.0 - sA) * (1.0 - cap) * uDab;
    vec3 plain = mix(mix(bench, mix(flat_, shd, 0.16), dab), mix(bench, uPaper, 0.7), cap);
    vec3 lit = mix(mix(plain, flat_, sA), steep, sB);
    vec3 hlf = mix(mix(lit, shd, 0.34), deepInk, sB);
    vec3 col = mix(mix(lit, hlf, max(halfT, rill)), shd, shade);

    float pm = dist * uPix * 1000.0;
    float fl = 0.0;
    for (int i = 0; i < 4; i++) { float per = 6.0 * pow(2.2, float(i));
      fl += aa(0.72, vnoise(vW.xz * (1000.0 / per) + 17.0 * float(i))) * smoothstep(per / 11.0, per / 8.5, pm) * (1.0 - smoothstep(per / 4.6, per / 3.6, pm)); }
    float flutes = sB * aa(thB * 1.15, slope) * min(fl, 1.0) * uFlute;
    col = mix(col, mix(deepInk, shd, 0.35), flutes * (1.0 - shade * 0.6));

    float wood = mtn * (1.0 - aa(uSnowLine - 60.0 - 5.0 * clamp(hollow, -20.0, 20.0) + 120.0 * w2, hC)) * (1.0 - aa(0.78 + 0.2 * w2, slope));
    vec3 woodInk = mix(uWoodNear, uWoodFar, smoothstep(uDepth.z, uDepth.w * 1.3, dist)); woodInk = mix(woodInk, P(uShade, 4.0), under);
    col = mix(col, mix(woodInk, woodInk * mix(vec3(1.0), shadeInk, 0.6), shade), wood * uWood);

    float south = -g.y / max(slope, 1e-4) * clamp(slope / 0.35, 0.0, 1.0);
    float line = uSnowLine + 170.0 * south - 7.0 * clamp(hollow, -18.0, 18.0) + 260.0 * w1 + 90.0 * w2;
    float snow = aa(line, hC) * (1.0 - aa(0.95 + 0.3 * w2, slope));
    col = mix(col, mix(uSnow, uSnowShade, max(shade, 0.35 * halfT)), snow);

    float glint = max(aa(0.52, fbm(vW.xz * vec2(1.7, 4.6) + 5.0)), aa(0.7 + 0.1 * w2, relN)) * (1.0 - sA);
    vec3 rock = mix(mix(mix(uSteep[4], uFlat[4], glint), mix(uSteep[4], uFlat[4], 0.35), sA), uShade[4], max(sB, shade * sA));
    float faceH = dot(n.xz, normalize(uSun.xz + 1e-5));
    vec3 form = mix(uShade[4], mix(uSteep[4], mix(uSteep[4], uFlat[4], 0.55), aa(-0.1 + 0.05 * w2, faceH)), aa(-0.42 + 0.05 * w2, faceH));
    rock = mix(rock, mix(mix(uSteep[4], uFlat[4], glint), form, sA), model * (1.0 - sB));
    rock = mix(rock, uShade[4], flutes * 0.7);
    col = mix(col, rock, under);

    #ifndef WIDE
      float dR = (1.0 - texture2D(tRiver, vW.xz / (uMainHalf * 2.0) + 0.5).r) * uRiverR;
      float river = 1.0 - aa(58.0 + 14.0 * w2, dR);
      col = mix(col, mix(uRiver, uRiver * mix(vec3(1.0), shadeInk, 0.5), shade * 0.7), river);
      float dT = (1.0 - texture2D(tTrail, vW.xz / (uMainHalf * 2.0) + 0.5).r) * uRiverR;
      float trail = (1.0 - smoothstep(0.55, 1.0, dT / max(pm * 1.6, 14.0))) * smoothstep(0.3, 0.42, vnoise(vW.xz * 4.0 + 5.0)) * (1.0 - smoothstep(9.0, 16.0, pm)) * (1.0 - river) * uTrail;
    #else
      float river = 0.0, trail = 0.0;
    #endif

    float lower = step(0.0, dFdx(slope) * dFdx(hC) + dFdy(slope) * dFdy(hC));
    float far_ = 1.0 - smoothstep(3.5, 7.5, pm);
    float run = fbm(vW.xz * 0.9 + 21.0) - 0.5;
    float cut = hair(thB, slope, uLineW * (0.7 + 0.6 * smoothstep(-0.1, 0.2, run + 0.25 * lower))) * smoothstep(-0.2, -0.08, run + 0.3 * lower) * (1.0 - snow) * (1.0 - river) * far_;
    float brk = smoothstep(0.007, 0.014, fwidth(slope) * uDpr / pm);
    cut = max(cut, hair(thA, slope, uLineW * 0.8) * 0.5 * brk * smoothstep(0.0, 0.12, run) * (1.0 - sB) * (1.0 - snow) * (1.0 - river) * far_);

    float mist = uMistO * clamp(1.0 - (t - 0.2) / 2.6, 0.0, 1.0) * pow(1.0 - rel, 1.4);
    mist = max(mist, smoothstep(22.0, 80.0, dist) * 0.75);
    col = mix(col, uMist, mist * (1.0 - 0.5 * snow));
    float sy = gl_FragCoord.y / uRes.y;
    col = mix(col, uDeep, uDeepO * under * smoothstep(0.34, 0.0, sy));
    col = mix(col, mix(P(uKey, t), uMist, 0.5 * mist), cut * 0.85);
    col = mix(col, mix(uPaper, uSnow, 0.5), trail * (1.0 - 0.6 * under));

    float mott = (vnoise(vW.xz * 23.0) - 0.5) * 0.045 * (1.0 - smoothstep(4.0, 9.0, pm)) + (vnoise(vW.xz * 4.1 + 9.0) - 0.5) * 0.04 * (1.0 - smoothstep(22.0, 50.0, pm))
               + (vnoise(vW.xz * 0.9 + 3.0) - 0.5) * 0.035;
    col *= 1.0 + mott * (1.0 - snow) * uMott;
    float gap = hair(thA, slope, 0.7) * brk * (1.0 - sB) * (1.0 - shade) * (1.0 - smoothstep(5.0, 9.0, pm));
    col = mix(col, uPaper, gap * uGap * smoothstep(0.5, 0.75, vnoise(vW.xz * 2.4 + 1.0)) * (1.0 - under) * (1.0 - cut));
    gl_FragColor = vec4(col, dist);
  }`;

const SKY = {
  vert: /* glsl */ `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
  frag: /* glsl */ `precision highp float; uniform vec3 uSky[4], uBand; uniform float uHorizon, uStars, uToSun; uniform vec2 uRes; uniform mat4 uProjInv, uCamWorld; varying vec2 vUv;
    ${NOISE}
    void main() {
      float s = clamp((vUv.y - uHorizon) / max(1.0 - uHorizon, 0.05), -0.4, 1.0);
      s *= 1.0 - 0.62 * uToSun;
      vec3 col = mix(uSky[2], uSky[3], smoothstep(0.0, -0.3, s));
      col = mix(col, uSky[1], smoothstep(0.0, 0.5, s));
      col = mix(col, uSky[0], smoothstep(0.42, 1.0, s));
      vec2 p = gl_FragCoord.xy;
      float grain = vnoise(vec2(p.x * 0.0022, p.y * 0.09 + 5.0 * vnoise(p * vec2(0.0013, 0.007))));
      float top = (1.0 - vUv.y) * uRes.y;
      col = mix(col, uBand, smoothstep(0.17 * uRes.y, 0.0, top + 0.035 * uRes.y * (grain - 0.5)) * 0.8);
      // stars locked to true 3D celestial coordinates so they track the peaks 1:1
      vec4 v = uProjInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
      vec3 dir = normalize((uCamWorld * vec4(v.xyz / v.w, 0.0)).xyz);
      vec2 sp = vec2(atan(dir.x, dir.z), asin(clamp(dir.y, -1.0, 1.0))) * 26.0, si = floor(sp); float sh = hash(si + 3.7);
      vec2 so = (vec2(hash(si + 11.1), hash(si + 27.3)) - 0.5) * 0.7 + 0.5;
      float mag = 0.55 + 1.15 * floor(hash(si + 5.0) * 3.0) / 2.0;
      float star = step(0.62, sh) * (1.0 - smoothstep(0.014, 0.024, length(fract(sp) - so) / mag)) * smoothstep(0.08, 0.3, s);
      col = mix(col, vec3(0.93, 0.90, 0.84) * (0.74 + 0.26 * hash(si + 9.2)), star * uStars);
      gl_FragColor = vec4(col, 60000.0);
    }`,
};

const POST = {
  vert: /* glsl */ `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  frag: /* glsl */ `precision highp float; uniform sampler2D tScene; uniform vec2 uRes; uniform float uDpr, uKeyW, uGrain; uniform vec3 uKey[5]; uniform vec4 uDepth;
    uniform mat4 uProjInv, uCamWorld; uniform vec3 uCamPos; varying vec2 vUv;
    ${NOISE}
    float W_(vec2 u) { return 1.0 / texture2D(tScene, u).a; }
    vec3 K(float t) { t = clamp(t, 0.0, 4.0); int i = int(min(floor(t), 3.0)); return mix(uKey[i], uKey[i + 1], t - float(i)); }
    void main() {
      vec4 c = texture2D(tScene, vUv); vec3 col = c.rgb;
      vec2 px = 1.0 / uRes;
      float w0 = W_(vUv), o = uDpr * uKeyW;
      float wl = W_(vUv - vec2(o * px.x, 0.0)), wr = W_(vUv + vec2(o * px.x, 0.0)), wd = W_(vUv - vec2(0.0, o * px.y)), wu = W_(vUv + vec2(0.0, o * px.y));
      float wmax = max(max(max(wl, wr), max(wu, wd)), w0), near = 1.0 / wmax;
      float e = (abs(wl + wr - 2.0 * w0) + abs(wu + wd - 2.0 * w0)) / (wmax + 1e-7);
      vec4 v = uProjInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 dir = normalize((uCamWorld * vec4(v.xyz / v.w, 0.0)).xyz);
      vec3 wp = uCamPos + dir * near;
      float hand = vnoise(wp.xz * 5.0 + wp.y * 9.0);
      float line = smoothstep(0.05, 0.16, e) * mix(0.55, 1.0, smoothstep(0.25, 0.6, hand));
      float t = mix(3.0, 2.0, smoothstep(uDepth.z, uDepth.w, near)); t = mix(t, 0.0, smoothstep(uDepth.w, uDepth.w * 2.2, near)); t = mix(t, 4.0, 1.0 - smoothstep(uDepth.x, uDepth.y, near));
      col = mix(col, K(t), line * mix(0.9, 0.62, smoothstep(uDepth.z, uDepth.w * 2.0, near)));
      col += (hash(gl_FragCoord.xy + 0.5) - 0.5) * 0.008 * uGrain;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

function shrink(src, w, h) {
  const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1);
  const tmp = new Float32Array(nw * h), out = new Float32Array(nw * nh);
  const taps = (n, m) => {
    const s = n / m, t = [];
    for (let j = 0; j < m; j++) {
      const a = j * s, b = a + s, row = [];
      for (let i = Math.floor(a); i < Math.min(Math.ceil(b), n); i++) row.push(i, (Math.min(i + 1, b) - Math.max(i, a)) / s);
      t.push(row);
    }
    return t;
  };
  const tx = taps(w, nw), ty = taps(h, nh);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < nw; x++) {
      const r = tx[x]; let s = 0;
      for (let k = 0; k < r.length; k += 2) s += src[y * w + r[k]] * r[k + 1];
      tmp[y * nw + x] = s;
    }
  for (let y = 0; y < nh; y++)
    for (let x = 0; x < nw; x++) {
      const r = ty[y]; let s = 0;
      for (let k = 0; k < r.length; k += 2) s += tmp[r[k] * nw + x] * r[k + 1];
      out[y * nw + x] = s;
    }
  return { data: out, width: nw, height: nh };
}

function heightTexture(data, w, h, floatLinear) {
  const mips = [{ data, width: w, height: h }];
  while (mips.at(-1).width > 1 || mips.at(-1).height > 1) {
    const m = mips.at(-1);
    mips.push(shrink(m.data, m.width, m.height));
  }
  const half = !floatLinear;
  const tex = new THREE.DataTexture(mips[0].data, w, h, THREE.RedFormat, half ? THREE.HalfFloatType : THREE.FloatType);
  tex.mipmaps = half ? mips.map((m) => ({ data: Uint16Array.from(m.data, THREE.DataUtils.toHalfFloat), width: m.width, height: m.height })) : mips;
  if (half) tex.image = tex.mipmaps[0];
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function gridGeometry(n) {
  const pos = new Float32Array((n + 1) * (n + 1) * 3);
  const idx = new Uint32Array(n * n * 6);
  for (let j = 0, k = 0; j <= n; j++) for (let i = 0; i <= n; i++) { pos[k++] = i; pos[k++] = j; pos[k++] = 0; }
  for (let j = 0, k = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
      idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
    }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  const node = new THREE.InstancedBufferAttribute(new Float32Array(4096 * 4), 4);
  node.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("aNode", node);
  g.instanceCount = 0;
  return g;
}

function lineTexture(line, sub, OW, OH, OR) {
  const d = new Uint8Array(OW * OH);
  const pts = new THREE.CatmullRomCurve3(
    line.map((p) => V3(p[0] * (OW - 1), 0, p[1] * (OH - 1))),
    false,
    "centripetal",
  )
    .getPoints(line.length * sub)
    .map((p) => [p.x, p.z]);
  for (let s = 0; s < pts.length - 1; s++) {
    const [ax, ay] = pts[s], [bx, by] = pts[s + 1];
    const vx = bx - ax, vy = by - ay, ll = vx * vx + vy * vy || 1;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - OR));
    const x1 = Math.min(OW - 1, Math.ceil(Math.max(ax, bx) + OR));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by) - OR));
    const y1 = Math.min(OH - 1, Math.ceil(Math.max(ay, by) + OR));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const t = clamp(((x - ax) * vx + (y - ay) * vy) / ll, 0, 1);
        const dd = Math.hypot(x - ax - vx * t, y - ay - vy * t);
        const val = Math.max(0, 255 * (1 - dd / OR)) | 0;
        if (val > d[y * OW + x]) d[y * OW + x] = val;
      }
  }
  const tex = new THREE.DataTexture(d, OW, OH, THREE.RedFormat);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

class Land {
  constructor({ data, w, h, x0, z0, x1, z1, minM, sink = 0, defines = {}, textures = {}, shared, floatLinear }) {
    Object.assign(this, { w, h, x0, z0, minM, sink });
    this.cx = (x1 - x0) / (w - 1);
    this.cz = (z1 - z0) / (h - 1);
    const nx = Math.ceil((w - 1) / G), nz = Math.ceil((h - 1) / G);
    let lo = new Float32Array(nx * nz).fill(1e9);
    let hi = new Float32Array(nx * nz).fill(-1e9);
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        let a = 1e9, b = -1e9;
        for (let y = j * G, y1 = Math.min(y + G, h - 1); y <= y1; y++)
          for (let x = i * G, x1 = Math.min(x + G, w - 1), o = y * w; x <= x1; x++) {
            const v = data[o + x];
            if (v < a) a = v;
            if (v > b) b = v;
          }
        lo[j * nx + i] = a;
        hi[j * nx + i] = b;
      }
    this.pyr = [{ lo, hi, nx, nz }];
    while (this.pyr.at(-1).nx > 1 || this.pyr.at(-1).nz > 1) {
      const p = this.pyr.at(-1), mx = Math.ceil(p.nx / 2), mz = Math.ceil(p.nz / 2);
      const l2 = new Float32Array(mx * mz).fill(1e9), h2 = new Float32Array(mx * mz).fill(-1e9);
      for (let j = 0; j < p.nz; j++)
        for (let i = 0; i < p.nx; i++) {
          const k = (j >> 1) * mx + (i >> 1);
          l2[k] = Math.min(l2[k], p.lo[j * p.nx + i]);
          h2[k] = Math.max(h2[k], p.hi[j * p.nx + i]);
        }
      this.pyr.push({ lo: l2, hi: h2, nx: mx, nz: mz });
    }
    this.top = this.pyr.length - 1;
    this.uniforms = {
      ...shared,
      tH: U(heightTexture(data, w, h, floatLinear)),
      uTexSize: U(new THREE.Vector2(w, h)),
      uOrg: U(new THREE.Vector2(x0, z0)),
      uCell: U(new THREE.Vector2(this.cx, this.cz)),
      uMaxCell: U(new THREE.Vector2(w - 1, h - 1)),
      uRange0: U(10),
      uMinM: U(minM),
      uSink: U(sink),
      ...textures,
    };
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, defines, vertexShader: LAND_VERT, fragmentShader: LAND_FRAG });
    this.full = new THREE.Mesh(gridGeometry(G), this.material);
    this.part = new THREE.Mesh(gridGeometry(G / 2), this.material);
    this.full.frustumCulled = this.part.frustumCulled = false;
    this.box = new THREE.Box3();
  }
  yOf(m) { return (m - this.minM) * 0.001 * EX - this.sink; }
  nodeBox(L, i, j) {
    const p = this.pyr[L], s = G << L, k = j * p.nx + i;
    this.box.min.set(this.x0 + i * s * this.cx, this.yOf(p.lo[k]), this.z0 + j * s * this.cz);
    this.box.max.set(this.x0 + Math.min((i + 1) * s, this.w - 1) * this.cx, this.yOf(p.hi[k]), this.z0 + Math.min((j + 1) * s, this.h - 1) * this.cz);
    return this.box;
  }
  select(cam, frustum, range0) {
    this.uniforms.uRange0.value = range0;
    const fa = this.full.geometry.attributes.aNode, pa = this.part.geometry.attributes.aNode;
    let nf = 0, np = 0;
    const put = (attr, n, x, z, s, L) => { if (n < 4096) attr.setXYZW(n, x, z, s, L); };
    const rec = (L, i, j) => {
      const p = this.pyr[L];
      if (i >= p.nx || j >= p.nz) return true;
      const b = this.nodeBox(L, i, j), r = range0 * (1 << L);
      if (b.distanceToPoint(cam) > r && L < this.top) return false;
      if (!frustum.intersectsBox(b)) return true;
      if (L === 0 || this.nodeBox(L, i, j).distanceToPoint(cam) > range0 * (1 << (L - 1))) {
        put(fa, nf++, i * (G << L), j * (G << L), 1 << L, L);
        return true;
      }
      for (let q = 0; q < 4; q++) {
        const ci = i * 2 + (q & 1), cj = j * 2 + (q >> 1);
        if (!rec(L - 1, ci, cj)) {
          const c = this.pyr[L - 1];
          if (ci < c.nx && cj < c.nz && frustum.intersectsBox(this.nodeBox(L - 1, ci, cj))) {
            put(pa, np++, ci * (G << (L - 1)), cj * (G << (L - 1)), 1 << L, L);
          }
        }
      }
      return true;
    };
    rec(this.top, 0, 0);
    this.full.geometry.instanceCount = Math.min(nf, 4096);
    this.part.geometry.instanceCount = Math.min(np, 4096);
    fa.needsUpdate = pa.needsUpdate = true;
  }
}

async function decodeHeights(img, minM, maxM) {
  const w = img.naturalWidth, h = img.naturalHeight;
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const cx = cv.getContext("2d", { willReadFrequently: true });
  cx.drawImage(img, 0, 0);
  const d = cx.getImageData(0, 0, w, h).data;
  const out = new Float32Array(w * h);
  const sp = maxM - minM;
  for (let i = 0; i < w * h; i++) out[i] = minM + ((d[i * 4] * 256 + d[i * 4 + 1]) / 65535) * sp;
  return { data: out, w, h };
}

async function initWorld() {
  const hero = document.querySelector(".hero");
  const heroFrame = hero?.querySelector(".hero-frame");
  const endPrint = document.querySelector(".end-print");
  if (!heroFrame && !endPrint) return;

  const canvas = document.createElement("canvas");
  canvas.className = "live";
  canvas.setAttribute("aria-hidden", "true");

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const gl = renderer.getContext();
  if (!gl) return;
  const floatLinear = !!gl.getExtension("OES_texture_float_linear");
  gl.getExtension("EXT_color_buffer_float");
  gl.getExtension("EXT_color_buffer_half_float");

  // Load real 15 m La Sal DEM + wide horizon terrain + baked lighting once
  const [meta, enc, wm, trail, water, hiImg, wideImg] = await Promise.all([
    fetch(BASE + "dem.json").then((r) => r.json()),
    fetch(BASE + "dem-hi.json").then((r) => r.json()),
    fetch(BASE + "wide.json").then((r) => r.json()),
    fetch(BASE + "trail.json").then((r) => r.json()),
    fetch(BASE + "water.json").then((r) => r.json()),
    loadImage(BASE + "dem-hi.webp"),
    loadImage(BASE + "wide-2048.webp"),
  ]);

  const hi = await decodeHeights(hiImg, enc.min_m, enc.max_m);
  const wide = await decodeHeights(wideImg, wm.min_m, wm.max_m);
  const W = meta.width_km, H = meta.height_km, MIN_M = meta.min_m;
  const uvOfLatLon = (lat, lon) => [
    (lon - meta.west) / (meta.east - meta.west),
    (merc(meta.north) - merc(lat)) / (merc(meta.north) - merc(meta.south)),
  ];
  const [wu0, wv0] = uvOfLatLon(wm.north, wm.west);
  const [wu1, wv1] = uvOfLatLon(wm.south, wm.east);
  const elevation = (u, v) => {
    const x = clamp(u, 0, 1) * (hi.w - 1), y = clamp(v, 0, 1) * (hi.h - 1);
    const x0 = Math.min(Math.floor(x), hi.w - 2), y0 = Math.min(Math.floor(y), hi.h - 2);
    const fx = x - x0, fy = y - y0, i = y0 * hi.w + x0;
    const m = hi.data;
    return m[i] * (1 - fx) * (1 - fy) + m[i + 1] * fx * (1 - fy) + m[i + hi.w] * (1 - fx) * fy + m[i + hi.w + 1] * fx * fy;
  };
  const yOf = (m) => ((m - MIN_M) / 1000) * EX;
  const spot = ([u, v, m]) => V3((u - 0.5) * W, yOf(m < 1000 ? elevation(u, v) + m : m), (v - 0.5) * H);

  const ink = {
    flat: [0, 1, 2, 3, 4].map(() => V3()),
    steep: [0, 1, 2, 3, 4].map(() => V3()),
    shade: [0, 1, 2, 3, 4].map(() => V3()),
    key: [0, 1, 2, 3, 4].map(() => V3()),
    sky: [0, 1, 2, 3].map(() => V3()),
    band: V3(), woodFar: V3(), woodNear: V3(), snow: V3(), snowShade: V3(), mist: V3(), deep: V3(), river: V3(), paper: V3(),
  };

  const shared = {
    uSun: U(V3()), uCut: U(new THREE.Vector4()), uLit: U(new THREE.Vector2()),
    uBench: U(0.3), uMistO: U(0.3), uDeepO: U(0.3), uStars: U(0),
    uFlat: U(ink.flat), uSteep: U(ink.steep), uShade: U(ink.shade), uKey: U(ink.key), uSky: U(ink.sky), uBand: U(ink.band),
    uWoodFar: U(ink.woodFar), uWoodNear: U(ink.woodNear), uSnow: U(ink.snow), uSnowShade: U(ink.snowShade),
    uMist: U(ink.mist), uDeep: U(ink.deep), uRiver: U(ink.river), uPaper: U(ink.paper),
    uCamPos: U(V3()), uPix: U(0.001), uDpr: U(1), uRes: U(new THREE.Vector2(1, 1)), uDepth: U(new THREE.Vector4(1.5, 3, 6, 18)),
    uFoot: U(new THREE.Vector4(0, 0, 0, 0)), uFootR: U(1),
    uEX: U(EX), uMainHalf: U(new THREE.Vector2(W / 2, H / 2)),
    uSlope: U(new THREE.Vector2(0.22, 0.84)), uGen: U(0.5), uLodBias: U(1.2), uBroad: U(3.5),
    uLineW: U(1.5), uTrail: U(0.8), uStrata: U(0.2), uBed: U(125), uFlute: U(1), uGap: U(0.16), uRill: U(0.3),
    uMott: U(1), uFarGen: U(0.9), uCap: U(0.6), uDab: U(1), uIsle: U(0.62), uWood: U(1), uSnowLine: U(3250), uMtn: U(2500),
  };

  function applyPalette(hourKey) {
    const a = PRINTS[hourKey];
    const setc = (v, h) => { const p = hex(h); v.set(p[0], p[1], p[2]); };
    for (const k of ["flat", "steep", "shade", "key"]) for (let d = 0; d < 5; d++) setc(ink[k][d], a[k][d]);
    for (let d = 0; d < 4; d++) setc(ink.sky[d], a.sky[d]);
    setc(ink.woodFar, a.wood[0]);
    setc(ink.woodNear, a.wood[1]);
    for (const k of ["band", "snow", "snowShade", "mist", "deep", "river", "paper"]) setc(ink[k], a[k]);
    shared.uSun.value.copy(sunVec(a.sun));
    shared.uCut.value.set(...a.cut);
    shared.uLit.value.set(a.lit, a.half);
    shared.uBench.value = a.bench;
    shared.uMistO.value = a.mistO;
    shared.uDeepO.value = a.deepO;
    shared.uStars.value = a.stars;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 2, 0.08, 400);
  const tri = new THREE.BufferGeometry();
  tri.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uHorizon: U(0.5), uToSun: U(0), uProjInv: U(new THREE.Matrix4()), uCamWorld: U(new THREE.Matrix4()) },
    vertexShader: SKY.vert, fragmentShader: SKY.frag, depthTest: false, depthWrite: false,
  });
  { const m = new THREE.Mesh(tri, skyMat); m.frustumCulled = false; m.renderOrder = -10; scene.add(m); }

  const OW = 2048, OH = Math.round((OW * H) / W), OR = 14;
  const tMore = dataTex(BASE + "wgl-more.webp");
  const mainLand = new Land({
    data: hi.data, w: hi.w, h: hi.h, x0: -W / 2, z0: -H / 2, x1: W / 2, z1: H / 2, minM: MIN_M,
    shared, floatLinear,
    textures: {
      tLight: U(dataTex(BASE + "wgl-light.webp")),
      tMore: U(tMore),
      tRiver: U(lineTexture(water.river, 8, OW, OH, OR)),
      tTrail: U(lineTexture(trail.points.filter((_, i) => i % 2 === 0), 2, OW, OH, OR)),
      uRiverR: U((OR * W * 1000) / (OW - 1)),
    },
  });
  const farLand = new Land({
    data: wide.data, w: wide.w, h: wide.h,
    x0: (wu0 - 0.5) * W, z0: (wv0 - 0.5) * H, x1: (wu1 - 0.5) * W, z1: (wv1 - 0.5) * H,
    minM: MIN_M, sink: 0.025 * EX, defines: { WIDE: 1 }, shared, floatLinear,
    textures: { tLight: U(dataTex(BASE + "wgl-wide.webp")), tMore: U(tMore), tRiver: U(null), tTrail: U(null), uRiverR: U(1) },
  });
  scene.add(mainLand.full, mainLand.part, farLand.full, farLand.part);

  const postMat = new THREE.ShaderMaterial({
    uniforms: { ...shared, tScene: U(null), uKeyW: U(1.1), uGrain: U(1), uProjInv: U(new THREE.Matrix4()), uCamWorld: U(new THREE.Matrix4()) },
    vertexShader: POST.vert, fragmentShader: POST.frag, depthTest: false, depthWrite: false,
  });
  const postScene = new THREE.Scene();
  { const m = new THREE.Mesh(tri, postMat); m.frustumCulled = false; postScene.add(m); }
  const postCam = new THREE.Camera();

  // Precompute camera stands
  const stands = {};
  for (const [k, raw] of Object.entries(STANDS)) {
    const mk = (v) => {
      const f = v.foot;
      return {
        hour: v.hour,
        pos: spot(v.eye),
        at: spot(v.look),
        fov: v.fov,
        tilt: v.tilt ?? TILT,
        depth: v.depth,
        foot: f ? new THREE.Vector4((f[0] - 0.5) * W, (f[1] - 0.5) * H, f[2], f[3]) : new THREE.Vector4(0, 0, 0, 0),
        reach: f ? Math.hypot((f[0] - v.eye[0]) * W, (f[1] - v.eye[1]) * H) + f[2] + 0.6 : 1,
      };
    };
    stands[k] = { wide: mk(raw), tall: raw.tall ? mk({ ...raw, ...raw.tall }) : mk(raw) };
  }

  let host = null;
  let standKey = null;
  let rt = null;
  let cssW = 1, cssH = 1, dpr = 1, pxCap = 3.2e6;
  let running = false, dead = false, drawn = 0;
  let lastT = 0, clock = 0;
  let yaw = 0, pitch = 0, yawTo = 0, pitchTo = 0;
  let drag = null, releaseAt = 0;

  const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), fwd = V3(), UP = V3(0, 1, 0);

  function resize() {
    if (!host) return;
    cssW = host.clientWidth; cssH = host.clientHeight;
    if (!cssW || !cssH) return;
    dpr = Math.min(devicePixelRatio || 1, 2);
    if (cssW * cssH * dpr * dpr > pxCap) dpr = Math.sqrt(pxCap / (cssW * cssH));
    renderer.setPixelRatio(dpr);
    renderer.setSize(cssW, cssH, false);
    const pw = Math.max(1, Math.round(cssW * dpr)), ph = Math.max(1, Math.round(cssH * dpr));
    rt?.dispose();
    rt = new THREE.WebGLRenderTarget(pw, ph, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    postMat.uniforms.tScene.value = rt.texture;
    shared.uRes.value.set(pw, ph);
    shared.uDpr.value = dpr;
    camera.aspect = cssW / cssH;
  }

  function detach() {
    if (host) {
      host.removeAttribute("data-live");
      host.removeAttribute("data-drag");
    }
    canvas.removeAttribute("data-on");
    drag = null;
    host = null;
    standKey = null;
    drawn = 0;
  }

  function attach(box, key) {
    if (dead) return;
    if (host === box && standKey === key) return;
    if (host && host !== box) {
      host.removeAttribute("data-live");
      host.removeAttribute("data-drag");
    }
    host = box;
    standKey = key;
    yaw = pitch = yawTo = pitchTo = 0;
    drag = null;
    releaseAt = 0;
    drawn = 0;
    canvas.removeAttribute("data-on");
    if (canvas.parentElement !== box) box.append(canvas);
    applyPalette(STANDS[key].hour);
    resize();
    if (!running) {
      running = true;
      lastT = performance.now();
      requestAnimationFrame(frame);
    }
  }

  // Bind click-and-drag 3D look-around on both viewports
  for (const box of [heroFrame, endPrint]) {
    if (!box) continue;
    box.addEventListener("dragstart", (e) => e.preventDefault());
    box.addEventListener("pointerdown", (e) => {
      if (host !== box || dead || !canvas.hasAttribute("data-on")) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: yawTo, pitch: pitchTo };
      releaseAt = 0;
      box.setAttribute("data-drag", "");
      try { box.setPointerCapture(e.pointerId); } catch {}
    });
    box.addEventListener("pointermove", (e) => {
      if (!drag || host !== box || e.pointerId !== drag.id) return;
      const scale = 0.52 / Math.max(cssW, 420);
      yawTo = clamp(drag.yaw + (e.clientX - drag.x) * scale, -YAW_MAX, YAW_MAX);
      pitchTo = clamp(drag.pitch + (e.clientY - drag.y) * scale * 0.55, PITCH_MIN, PITCH_MAX);
    });
    const drop = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      drag = null;
      releaseAt = performance.now();
      box.removeAttribute("data-drag");
      try { box.releasePointerCapture(e.pointerId); } catch {}
    };
    box.addEventListener("pointerup", drop);
    box.addEventListener("pointercancel", drop);
    box.addEventListener("dblclick", () => {
      if (host !== box) return;
      yawTo = 0; pitchTo = 0; releaseAt = 0;
    });
  }

  canvas.addEventListener("webglcontextlost", () => {
    dead = true;
    detach();
  });

  // Track which viewport is visible and which hero view is selected
  const vis = new Map();
  let heroNear = false, endNear = false;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  function sync() {
    if (dead || calm.matches || document.visibilityState !== "visible") {
      running = false;
      if (calm.matches) detach();
      return;
    }
    const heroKey = hero?.dataset.view && hero.dataset.view in STANDS ? hero.dataset.view : null;
    if (heroFrame && heroNear && heroKey) {
      attach(heroFrame, heroKey);
      if (!running) { running = true; lastT = performance.now(); requestAnimationFrame(frame); }
      return;
    }
    if (endPrint && endNear) {
      attach(endPrint, "night");
      if (!running) { running = true; lastT = performance.now(); requestAnimationFrame(frame); }
      return;
    }
    // Neither live viewport is active/visible
    if (host === heroFrame && !heroKey) detach();
    running = false;
  }

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.target === heroFrame) heroNear = e.isIntersecting;
        if (e.target === endPrint) endNear = e.isIntersecting;
        vis.set(e.target, e.isIntersecting);
      }
      sync();
    },
    { rootMargin: "200px" },
  );
  if (heroFrame) io.observe(heroFrame);
  if (endPrint) io.observe(endPrint);

  const ro = new ResizeObserver(() => { if (host) resize(); });
  if (heroFrame) ro.observe(heroFrame);
  if (endPrint) ro.observe(endPrint);

  if (hero) {
    new MutationObserver(sync).observe(hero, { attributes: true, attributeFilter: ["data-view"] });
  }
  calm.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  sync();

  function frame(now) {
    if (!running || !host || !standKey || dead || document.visibilityState !== "visible") {
      running = false;
      return;
    }
    requestAnimationFrame(frame);
    const dt = clamp((now - lastT) / 1000, 0, 0.1);
    lastT = now;

    if (!drag) {
      clock += dt;
      // Hold user's looked-at vantage briefly after release, then gently glide back toward center
      if (releaseAt && now - releaseAt > 3000) {
        const decay = Math.exp(-dt * 0.28);
        yawTo *= decay;
        pitchTo *= decay;
        if (Math.hypot(yawTo, pitchTo) < 0.002) {
          yawTo = 0; pitchTo = 0; releaseAt = 0;
        }
      }
    }

    const kk = 1 - Math.exp(-dt * (drag ? 6.5 : 3.0));
    yaw += (yawTo - yaw) * kk;
    pitch += (pitchTo - pitch) * kk;

    const upright = cssW / Math.max(cssH, 1) < 0.8;
    const p = upright ? stands[standKey].tall : stands[standKey].wide;

    shared.uFoot.value.copy(p.foot);
    shared.uFootR.value = p.reach;
    shared.uDepth.value.set(...p.depth);

    const idleYaw = Math.sin((2 * Math.PI * clock) / 48) * 0.022;
    const idlePitch = Math.sin((2 * Math.PI * clock) / 64) * 0.004;

    camera.position.copy(p.pos);
    const wideF = smooth(0.6, 1.6, camera.aspect);
    const vf = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad((p.fov * lerp(0.42, 1, wideF)) / 2)) / camera.aspect);
    camera.fov = THREE.MathUtils.radToDeg(vf);
    camera.updateProjectionMatrix();
    camera.up.set(0, 1, 0);
    camera.lookAt(p.at);
    camera.rotateOnWorldAxis(UP, yaw + idleYaw);
    camera.rotateX(pitch + idlePitch - p.tilt * vf * (1 - wideF));
    camera.updateMatrixWorld();

    const pixCss = (2 * Math.tan(vf / 2)) / Math.max(cssH, 1);
    shared.uCamPos.value.copy(p.pos);
    shared.uPix.value = pixCss;
    shared.uDpr.value = dpr;

    camera.getWorldDirection(fwd);
    const sv = shared.uSun.value;
    const fLen = Math.hypot(fwd.x, fwd.z) || 1;
    const sLen = Math.hypot(sv.x, sv.z) || 1;
    skyMat.uniforms.uToSun.value = Math.max(0, ((fwd.x / fLen) * sv.x + (fwd.z / fLen) * sv.z) / sLen) ** 2 * (1 - smooth(0.15, 0.45, sv.y));
    skyMat.uniforms.uHorizon.value = 0.5 - (fwd.y / fLen) / (2 * Math.tan(vf / 2));
    skyMat.uniforms.uProjInv.value.copy(camera.projectionMatrixInverse);
    skyMat.uniforms.uCamWorld.value.copy(camera.matrixWorld);

    pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(pm);
    const pixGeo = (2 * Math.tan(vf / 2)) / Math.min(Math.max(cssH, 1), 800);
    mainLand.select(p.pos, frustum, mainLand.cx / (PXT * pixGeo));
    farLand.select(p.pos, frustum, farLand.cx / (PXT * pixGeo));

    postMat.uniforms.uProjInv.value.copy(camera.projectionMatrixInverse);
    postMat.uniforms.uCamWorld.value.copy(camera.matrixWorld);

    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);

    if (++drawn === 2) {
      canvas.setAttribute("data-on", "");
      host.setAttribute("data-live", "");
    }
  }
}

const calm0 = matchMedia("(prefers-reduced-motion: reduce)");
const saving = navigator.connection?.saveData;
if (!calm0.matches && !saving) {
  if ("requestIdleCallback" in window) requestIdleCallback(() => void initWorld().catch(() => undefined), { timeout: 1500 });
  else setTimeout(() => void initWorld().catch(() => undefined), 150);
}
