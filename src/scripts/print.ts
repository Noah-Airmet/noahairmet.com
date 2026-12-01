// Prototype C: the La Sal prints, live. The two prints in the hero's picker and the one that
// closes the page are La Sal Institute's woodblock views; here they are printed the way
// lasalinstitute.org's print series prints them (prototypes/woodblock-series.html in that
// repo, ported): each view is four sheets of ink blocks cut into depth layers, and the eye
// drifts slowly between the layers.
//
// The still picture is always there first. The canvas is drawn over it in the same framing
// and faded in, and it is only ever an addition: reduced motion, Save-Data, no WebGL 2, a
// lost context or a block that fails to load all leave the still as it was.
//
// data/views.json is the two views (and the upright cut of the first) taken out of that
// repo's prototypes/data/views/views.json; the blocks are public/proto-img/views/<id>/.

import doc from "../data/views.json";

type Hour = keyof typeof doc.inks;
type ViewId = keyof typeof doc.views;
const LIVE: Record<string, { base: "arches" | "night"; hour: Hour }> = {
  arches: { base: "arches", hour: "alpenglow" },
  night: { base: "night", hour: "night" },
};

const PERIOD = 52; // seconds for the eye to go out and come back
const SLIDE = 24, RISE = 4, PUSH = 0.05, ZOOM = 0.02; // ambient drift, in print pixels
const DRAG_X_WIDE = 52, DRAG_X_UP = 34, DRAG_Y = 30; // max user pan, kept inside the cut's margin
const FPS = 30; // ambient drift is a tenth of a pixel a frame; interactive drag runs at 60fps
// The stills were drawn by La Sal Institute from blocks cut twice as large (its tools/build_wallpapers.sh),
// where the key line comes out fuller than these blocks give it. This much more of it matches them by eye.
const LINE = 1.5;
const REST = 20_000; // off screen this long and the blocks are let go

const VS = `#version 300 es
in vec2 aPos; out vec2 vUV;
void main() { vUV = vec2(aPos.x * .5 + .5, .5 - aPos.y * .5); gl_Position = vec4(aPos, 0., 1.); }`;

// The series' fragment shader with what this page never shows taken out (the inks going
// down one by one, snow, running water, cloud shadow, the sheet's edge). uOff keeps the
// paper where it was on the still, so the stars and the wash start in the same places.
const FS = `#version 300 es
precision highp float;
uniform sampler2D uA, uB, uC, uD;
uniform vec2 uTex; uniform vec2 uAtlas; uniform int uN; uniform float uOx[8];
uniform vec4 uCrop[8]; uniform vec3 uPar[8];
uniform vec2 uVP; uniform vec4 uView; uniform vec4 uPrint; uniform vec2 uOff;
uniform vec3 uFlat[5], uTalus[5], uCliff[5], uShade[5], uVeg[5], uKey[5];
uniform vec3 uSnow, uSnowShade, uWater, uMist, uDeep, uBare;
uniform float uMistO, uDeepO, uStars, uHz;
uniform vec3 uCut; uniform vec4 uSky[4];
uniform float uTime, uSharp, uTurn, uLine; uniform vec3 uBand;
in vec2 vUV; out vec4 o;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int k = 0; k < 4; k++) { s += a * vnoise(p); p = p * 2.03 + 17.; a *= .5; } return s; }
float sh(float m) { return clamp((m - .5) * uSharp * 1.5 + .5, 0., 1.); }
// read through a cubic, so an edge enlarged several times stays a knife cut
vec3 cub(sampler2D s, vec2 uv) {
  vec2 at = uAtlas;
  vec2 st = uv * at - .5, i = floor(st), f = st - i, f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1. - 3. * f + 3. * f2 - f3) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w3 = f3 / 6., w2 = 1. - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3, h0 = (i - .5 + w1 / g0) / at, h1 = (i + 1.5 + w3 / g1) / at;
  return g0.y * (g0.x * textureLod(s, vec2(h0.x, h0.y), 0.).rgb + g1.x * textureLod(s, vec2(h1.x, h0.y), 0.).rgb)
       + g1.y * (g0.x * textureLod(s, vec2(h0.x, h1.y), 0.).rgb + g1.x * textureLod(s, vec2(h1.x, h1.y), 0.).rgb);
}

void main() {
  vec2 paper = uOff + vUV * uView.zw;             // fixed to the sheet
  vec2 p = uView.xy + vUV * uView.zw;             // the same place in the blocks, before the eye moves
  vec2 pv = (p - uPrint.xy) / uPrint.zw;          // and on the whole print, 0..1

  vec3 acc = vec3(0.); float A = 0.;
  for (int i = 0; i < 8; i++) {
    if (i >= uN) break;
    vec3 par = uPar[i]; vec4 cr = uCrop[i];
    vec2 t = uVP + (p - uVP - par.xy) / par.z;
    float yy = t.y - cr.x;
    if (yy < 0.) continue;
    vec2 uv = vec2(uOx[i] + clamp(t.x, 2., uTex.x - 2.), cr.z + clamp(yy, 2., cr.y - 2.)) / uAtlas;
    vec3 a = cub(uA, uv);
    float al = sh(a.r);
    if (al < .004) continue;
    vec3 b = cub(uB, uv), c = cub(uC, uv), d = cub(uD, uv);
    float tau = a.g, x = clamp(tau, 0., 1.) * 4.; int j = int(min(floor(x), 3.)); float f = x - float(j);
    float water = step(.5, cr.w) * step(cr.w, 1.5), land = step(cr.w, 1.5);
    vec3 col = mix(uFlat[j], uFlat[j + 1], f);
    col = mix(col, mix(uTalus[j], uTalus[j + 1], f), sh(b.g));
    col = mix(col, mix(uCliff[j], uCliff[j + 1], f), sh(b.r));
    col = mix(col, mix(uVeg[j], uVeg[j + 1], f), sh(d.r));
    float sn = sh(b.b) * (1. - water), wa = sh(b.b) * water;
    col = mix(col, uSnow, sn);
    float s = sh(dot(c, uCut));
    vec3 shade = mix(uShade[j], uShade[j + 1], f) * (.62 + .38 * col / max(max(col.r, max(col.g, col.b)), .001));
    shade = mix(shade, uSnowShade, sn);
    col = mix(col, shade, s);
    col = mix(col, uWater, wa);
    float xm = clamp(tau - .22, 0., 1.) * 4.; int jm = int(min(floor(xm), 3.));
    col = mix(col, mix(uCliff[jm], uCliff[jm + 1], xm - float(jm)), d.g * .6);
    col = mix(col, uMist, smoothstep(uHz - uBand.x, uHz - uBand.y, pv.y) * uMistO * clamp((tau - uBand.z) / .15, 0., 1.) * land);   // the far ground pales toward its foot
    col = mix(col, uDeep, clamp((pv.y - .62) / .38, 0., 1.) * clamp(1. - tau * 2.2, 0., 1.) * uDeepO);
    float kg = clamp(uSharp * .9, 1., 3.);        // the key line keeps its width as the print is enlarged
    col = mix(col, mix(uKey[j], uKey[j + 1], f), clamp(((a.b - .502) * 2.01 * uLine - .3) * kg + .3, 0., 1.));
    col = mix(col, uBare, clamp((.502 - a.b) * 1.99, 0., 1.) * .5);    // a hairline of paper where blocks do not quite meet
    col = mix(col, uBare, .032 * smoothstep(.3, .8, fbm(t / 120. + float(i) * 3.1)));       // thin where the baren pressed lightly
    acc += (1. - A) * al * col; A += (1. - A) * al;
    if (A > .996) break;
  }

  // the sky: one long wash, darker in a band at the top
  float sy = clamp(pv.y / uHz + uTurn * .035 * sin(uTime * .21 + pv.x * 1.7), 0., 1.);
  vec3 sky = uSky[0].rgb;
  for (int k = 0; k < 3; k++) sky = mix(sky, uSky[k + 1].rgb, smoothstep(uSky[k].a, uSky[k + 1].a, sy));
  if (uStars > 0.) {
    vec2 sp0 = paper + vec2(uTime * 1.1, uTime * .35) * uTurn;        // the sky turns, slowly
    vec2 c = floor(sp0 / 46.), fc = fract(sp0 / 46.);
    float h = hash(c + 3.7);
    vec2 sp = vec2(hash(c + 11.1), hash(c + 23.9)) * .7 + .15;
    float r = (.5 + 2.2 * h * h) / 46.;
    float star = smoothstep(r, r * .55, length(fc - sp)) * step(.5, hash(c + 51.3)) * smoothstep(1.02, .8, sy);
    sky = mix(sky, vec3(.93, .9, .84), star * uStars * (.5 + .5 * h));
  }
  vec3 col = acc + (1. - A) * sky;
  col = mix(col, uBare, .022 * smoothstep(.25, .8, fbm(paper / 170.)) * (1. - A));   // the wash is a little uneven, as a wiped block prints
  o = vec4(col, 1.);
}`;

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const smooth = (t: number) => t * t * (3 - 2 * t);

/** One hour's inks as the shader wants them (near to far). */
function inksFor(hour: Hour) {
  const P = doc.inks[hour];
  const ramp = (k: "flat" | "talus" | "cliff" | "shade" | "veg" | "key") => new Float32Array(P[k].slice().reverse().flatMap(hex));
  return {
    flat: ramp("flat"), talus: ramp("talus"), cliff: ramp("cliff"), shade: ramp("shade"), veg: ramp("veg"), key: ramp("key"),
    snow: hex(P.snow), snowshade: hex(P.snowshade), water: hex(P.water), mist: hex(P.mist), deep: hex(P.deep),
    sky: new Float32Array((P.sky as [number, string][]).flatMap(([at, c]) => [...hex(c), at / 0.82])),
    mistO: P.mistO, deepO: P.deepO, stars: P.stars, cut: ["dawn", "noon", "dusk"].map((c) => +(P.cut === c)),
  };
}

/** Where the picture sits in its box: `object-position` as two fractions of the room left over. */
function position(img: HTMLImageElement, freeX: number, freeY: number): [number, number] {
  const parts = getComputedStyle(img).objectPosition.split(" ");
  // the browser gives back a percentage as written and a length in pixels ("50% 0px")
  const frac = (s: string | undefined, free: number) => {
    const n = parseFloat(s ?? "");
    if (!Number.isFinite(n)) return 0.5;
    return s!.endsWith("%") ? n / 100 : free ? n / free : 0;
  };
  return [frac(parts[0], freeX), frac(parts[1], freeY)];
}

async function bitmap(url: string): Promise<TexImageSource> {
  const res = await fetch(url);
  const blob = await res.blob();
  if (!res.ok || !blob.type.startsWith("image/")) throw new Error("no block");
  // the blocks are numbers, not colours: no colour management and no premultiplying
  return createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
}

class Print {
  private canvas = document.createElement("canvas");
  private gl: WebGL2RenderingContext | null = null;
  private prog: WebGLProgram | null = null;
  private U = new Map<string, WebGLUniformLocation | null>();
  private set: { id: ViewId; tex: WebGLTexture[] } | null = null;
  private loading: ViewId | null = null;
  private failed = new Set<ViewId>();
  private dead = false;
  private key: string | null = null;
  private running = false;
  private clock = 0;
  private last = 0;
  private drawn = 0;
  private slow = 0;
  private budget = 2.4e6; // device pixels drawn a frame, at most
  private pos: [number, number] | null = null;
  private rest = 0;
  // interactive camera pan (in print pixels at the nearest layer)
  private panX = 0;
  private panY = 0;
  private targetX = 0;
  private targetY = 0;
  private dragging = false;
  private pointerId = -1;
  private lastX = 0;
  private lastY = 0;
  private releaseAt = 0;
  near = false; // close to the screen
  skipped = false; // the browser is not rendering the box at all

  constructor(private box: HTMLElement, private still: () => HTMLImageElement | null) {
    this.canvas.className = "live";
    this.canvas.setAttribute("aria-hidden", "true");
    this.canvas.addEventListener("webglcontextlost", () => {
      this.dead = true;
      this.hide();
    });
    box.append(this.canvas);
    new ResizeObserver(() => {
      this.pos = null;
      this.sync();
    }).observe(box);
    this.bindDrag();
  }

  private bindDrag() {
    const down = (e: PointerEvent) => {
      if (!this.set || this.dead || !this.canvas.hasAttribute("data-on")) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      this.dragging = true;
      this.pointerId = e.pointerId;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.box.setAttribute("data-drag", "");
      try {
        this.box.setPointerCapture(e.pointerId);
      } catch {
        // synthetic or unsupported capture
      }
    };
    const move = (e: PointerEvent) => {
      if (!this.dragging || e.pointerId !== this.pointerId || !this.set) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      const v = doc.views[this.set.id];
      const maxX = v.cut === "up" ? DRAG_X_UP : DRAG_X_WIDE;
      // scale CSS pixels into print-pixel parallax so a medium drag explores the full depth
      const gain = (maxX * 2.2) / Math.max(320, this.box.clientWidth);
      this.targetX = Math.max(-maxX * 1.4, Math.min(maxX * 1.4, this.targetX + dx * gain));
      this.targetY = Math.max(-DRAG_Y * 1.4, Math.min(DRAG_Y * 1.4, this.targetY + dy * gain * 0.85));
    };
    const up = (e: PointerEvent) => {
      if (!this.dragging || e.pointerId !== this.pointerId) return;
      this.dragging = false;
      this.pointerId = -1;
      this.releaseAt = performance.now();
      this.box.removeAttribute("data-drag");
      try {
        this.box.releasePointerCapture(e.pointerId);
      } catch {
        // already released
      }
    };
    const reset = () => {
      if (!this.set) return;
      this.targetX = 0;
      this.targetY = 0;
      this.releaseAt = 0;
    };
    this.box.addEventListener("pointerdown", down);
    this.box.addEventListener("pointermove", move);
    this.box.addEventListener("pointerup", up);
    this.box.addEventListener("pointercancel", up);
    this.box.addEventListener("dblclick", reset);
  }

  /** Which print to show, or none. */
  want(key: string | null) {
    if (key === this.key) return;
    this.key = key;
    this.hide();
    this.sync();
  }

  stop() {
    this.key = null;
    this.hide();
    this.free();
  }

  private get seen() {
    return this.near && !this.skipped && document.visibilityState === "visible";
  }

  private id(): ViewId | null {
    const live = this.key ? LIVE[this.key] : null;
    const img = this.still();
    if (!live || !img) return null;
    // a phone gets the tall still, which is the upright cut of the same view
    const up = `${live.base}-up`;
    return /-tall\.\w+$/.test(img.currentSrc) && up in doc.views ? (up as ViewId) : live.base;
  }

  private hide() {
    this.canvas.removeAttribute("data-on");
    this.box.removeAttribute("data-live");
    this.box.removeAttribute("data-drag");
    this.dragging = false;
    this.panX = 0;
    this.panY = 0;
    this.targetX = 0;
    this.targetY = 0;
    this.drawn = 0;
  }

  private free() {
    if (this.set && this.gl) this.set.tex.forEach((t) => this.gl!.deleteTexture(t));
    this.set = null;
  }

  sync() {
    clearTimeout(this.rest);
    if (this.dead) return;
    const id = this.seen ? this.id() : null;
    if (!id) {
      // a photograph is up, or the print is off screen: nothing is drawn (the loop stops itself), and
      // after a while the blocks are let go (four sheets are some 80 MB on the card)
      if (this.seen) this.hide();
      if (this.set) this.rest = window.setTimeout(() => { this.hide(); this.free(); }, REST);
      return;
    }
    if (this.failed.has(id)) return this.hide();
    if (this.set?.id !== id) {
      this.hide();
      if (this.loading !== id) this.load(id);
      return;
    }
    if (!this.running) {
      this.running = true;
      this.last = 0;
      requestAnimationFrame(this.frame);
    }
  }

  private init() {
    if (this.gl) return true;
    // asks the browser for no print where the card would be emulated in software (some 50 ms a frame there)
    const gl = this.canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    const mk = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, mk(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return false;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(p, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.gl = gl;
    this.prog = p;
    return true;
  }

  private async load(id: ViewId) {
    this.loading = id;
    try {
      const v = doc.views[id];
      if (!this.init() || this.gl!.getParameter(this.gl!.MAX_TEXTURE_SIZE) < Math.max(...v.atlas)) {
        this.dead = true;
        return;
      }
      const gl = this.gl!;
      const ims = await Promise.all(["a", "b", "c", "d"].map((k) => bitmap(`/img/views/${id}/${k}.webp?${doc.stamp}`)));
      if (this.loading !== id || this.dead) return; // another print was asked for meanwhile
      this.free();
      const tex: WebGLTexture[] = [];
      for (const im of ims) {
        const t = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, im);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        tex.push(t);
        (im as ImageBitmap).close?.();
        await new Promise(requestAnimationFrame); // one sheet a frame, so the page never stalls on it
      }
      this.set = { id, tex };
      this.clock = 0;
    } catch {
      this.failed.add(id); // the still stays
    } finally {
      if (this.loading === id) this.loading = null;
    }
    this.sync();
  }

  private u(name: string) {
    if (!this.U.has(name)) this.U.set(name, this.gl!.getUniformLocation(this.prog!, name));
    return this.U.get(name)!;
  }

  private frame = (now: number) => {
    const set = this.set;
    if (this.dead || !this.seen || !set || set.id !== this.id()) {
      this.running = false;
      if (!this.dead) this.sync();
      return;
    }
    requestAnimationFrame(this.frame);
    const since = this.last ? now - this.last : 1000 / FPS;
    const active = this.dragging || Math.hypot(this.targetX - this.panX, this.targetY - this.panY) > 0.15;
    if (!active && since < 1000 / FPS - 3) return;
    this.last = now;
    const dt = Math.min(0.1, since / 1000);
    if (!active && this.drawn > 30) {
      // a chip that cannot keep up gets a softer picture rather than a stuttering one
      this.slow = since > 50 ? this.slow + 1 : Math.max(0, this.slow - 0.25);
      if (this.slow > 12 && this.budget > 9e5) {
        this.budget *= 0.7;
        this.slow = 0;
      }
    }
    // pause the ambient clock while dragging so the hand owns the camera; after release, hold briefly then gently drift back
    if (!this.dragging) {
      this.clock += dt;
      if (this.releaseAt && now - this.releaseAt > 1800) {
        const decay = Math.exp(-dt * 0.45);
        this.targetX *= decay;
        this.targetY *= decay;
        if (Math.hypot(this.targetX, this.targetY) < 0.08) {
          this.targetX = 0;
          this.targetY = 0;
          this.releaseAt = 0;
        }
      }
    }
    const ease = 1 - Math.exp(-dt * (this.dragging ? 16 : 7));
    this.panX += (this.targetX - this.panX) * ease;
    this.panY += (this.targetY - this.panY) * ease;
    this.draw(set);
  };

  private draw(set: { id: ViewId; tex: WebGLTexture[] }) {
    const gl = this.gl!, img = this.still(), v = doc.views[set.id];
    const bw = this.box.clientWidth, bh = this.box.clientHeight;
    if (!img || !img.naturalWidth || !bw || !bh) return;
    const { size: [W, H], print: [VW, VH] } = doc.cuts[v.cut as "wide" | "up"];

    // the part of the print the still shows (as the series cuts a still: all that fits, cropped evenly) ...
    const pa = VW / VH, sa = img.naturalWidth / img.naturalHeight;
    const sw = sa > pa ? VW : VH * sa, sh = sa > pa ? VW / sa : VH, sx = (VW - sw) / 2, sy = (VH - sh) / 2;
    // ... and the part of the still the box shows (`object-fit: cover` at its `object-position`)
    const k = Math.max(bw / img.naturalWidth, bh / img.naturalHeight);
    this.pos ??= position(img, bw - img.naturalWidth * k, bh - img.naturalHeight * k);
    const fw = bw / (img.naturalWidth * k), fh = bh / (img.naturalHeight * k);
    const vw = sw * fw, vh = sh * fh, vx = sx + (sw - vw) * this.pos[0], vy = sy + (sh - vh) * this.pos[1];

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = Math.min(1, Math.sqrt(this.budget / (bw * bh * dpr * dpr)));
    const cw = Math.round(bw * dpr * scale), ch = Math.round(bh * dpr * scale);
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }
    gl.viewport(0, 0, cw, ch);
    gl.useProgram(this.prog);

    // the eye: a slow slide and push, plus smooth user drag with rubber-band edge clamping
    const ph = 0.5 + 0.5 * Math.sin((2 * Math.PI * this.clock) / PERIOD);
    const near = v.layers[v.layers.length - 1].depth;
    const maxX = v.cut === "up" ? DRAG_X_UP : DRAG_X_WIDE;
    const ux = maxX * Math.tanh(this.panX / maxX);
    const uy = DRAG_Y * Math.tanh(this.panY / DRAG_Y);
    const pull = Math.min(1, Math.hypot(ux / maxX, uy / DRAG_Y));
    const ex = (((ph * 2 - 1) * SLIDE - ux) * near) / v.f;
    const ey = (((ph * 2 - 1) * RISE + uy) * near) / v.f;
    const ez = near * (1 - 1 / (1 + PUSH * ph + 0.025 * pull));
    const g = 1 + ZOOM * ph + 0.012 * pull;
    const n = v.layers.length, crop = new Float32Array(32), par = new Float32Array(24), ox = new Float32Array(8);
    v.layers.forEach((L, j) => {
      const i = n - 1 - j; // nearest first for the shader
      crop.set([L.y0, L.h, L.oy, L.water], i * 4);
      ox[i] = L.ox;
      const z = L.depth;
      par.set([(-v.f * ex) / z, (v.f * ey) / z, (z / (z - ez)) * g], i * 3);
    });

    ["uA", "uB", "uC", "uD"].forEach((nm, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, set.tex[i]);
      gl.uniform1i(this.u(nm), i);
    });
    const pal = inks[LIVE[this.key!].hour];
    gl.uniform2f(this.u("uTex"), W, H);
    gl.uniform2f(this.u("uAtlas"), v.atlas[0], v.atlas[1]);
    gl.uniform1i(this.u("uN"), n);
    gl.uniform1fv(this.u("uOx"), ox);
    gl.uniform4fv(this.u("uCrop"), crop);
    gl.uniform3fv(this.u("uPar"), par);
    gl.uniform2f(this.u("uVP"), v.vp[0], v.vp[1]);
    gl.uniform4f(this.u("uView"), (W - VW) / 2 + vx, (H - VH) / 2 + vy, vw, vh);
    gl.uniform4f(this.u("uPrint"), (W - VW) / 2, (H - VH) / 2, VW, VH);
    gl.uniform2f(this.u("uOff"), vx - sx - ux * 0.18, vy - sy - uy * 0.18);
    for (const k of ["flat", "talus", "cliff", "shade", "veg", "key"] as const) gl.uniform3fv(this.u(`u${k[0].toUpperCase()}${k.slice(1)}`), pal[k]);
    gl.uniform3fv(this.u("uSnow"), pal.snow);
    gl.uniform3fv(this.u("uSnowShade"), pal.snowshade);
    gl.uniform3fv(this.u("uWater"), pal.water);
    gl.uniform3fv(this.u("uMist"), pal.mist);
    gl.uniform3fv(this.u("uDeep"), pal.deep);
    gl.uniform3f(this.u("uBare"), 0xf3 / 255, 0xee / 255, 0xe4 / 255);
    gl.uniform1f(this.u("uMistO"), pal.mistO);
    gl.uniform1f(this.u("uDeepO"), pal.deepO);
    gl.uniform1f(this.u("uStars"), pal.stars);
    gl.uniform3fv(this.u("uCut"), pal.cut);
    gl.uniform4fv(this.u("uSky"), pal.sky);
    gl.uniform1f(this.u("uHz"), Math.min(1, Math.max(0.2, (v.vp[1] - (H - VH) / 2) / VH)));
    gl.uniform1f(this.u("uTime"), this.clock);
    gl.uniform1f(this.u("uTurn"), smooth(Math.min(1, this.clock / 6))); // the sky starts still, as on the still
    gl.uniform1f(this.u("uSharp"), Math.max(1, (cw / vw) * g)); // how far a block's own pixel is enlarged
    gl.uniform1f(this.u("uLine"), LINE);
    gl.uniform3fv(this.u("uBand"), v.mist);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (++this.drawn === 2) {
      this.canvas.setAttribute("data-on", "");
      this.box.setAttribute("data-live", "");
    }
  }
}

const inks = { alpenglow: inksFor("alpenglow"), night: inksFor("night") };

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

function begin() {
  const prints: { box: HTMLElement; print: Print; key: () => string | null }[] = [];
  // near the screen: fetch the blocks and draw. Away from it: stop.
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const p = prints.find((x) => x.box === e.target)?.print;
        if (!p) continue;
        p.near = e.isIntersecting;
        p.sync();
      }
    },
    { rootMargin: "200px" },
  );
  const add = (box: HTMLElement, still: () => HTMLImageElement | null, key: () => string | null) => {
    const print = new Print(box, still);
    prints.push({ box, print, key });
    // where the box is `content-visibility: auto`, the browser says when it stops rendering it.
    // The event does not bubble everywhere, so it is listened for on the box itself.
    box.addEventListener("contentvisibilityautostatechange", (e) => {
      print.skipped = (e as ContentVisibilityAutoStateChangeEvent).skipped;
      print.sync();
    });
    io.observe(box);
    return print;
  };

  const hero = document.querySelector<HTMLElement>(".hero");
  const frame = hero?.querySelector<HTMLElement>(".hero-frame");
  if (hero && frame) {
    const key = () => (hero.dataset.view && hero.dataset.view in LIVE ? hero.dataset.view : null);
    const print = add(frame, () => hero.querySelector<HTMLImageElement>(`.view[data-key="${hero.dataset.view}"] img`), key);
    // the picker (c.ts) changes data-view; a photograph there means no print
    new MutationObserver(() => {
      if (!calm.matches) print.want(key());
    }).observe(hero, { attributes: true, attributeFilter: ["data-view"] });
  }
  const end = document.querySelector<HTMLElement>(".end-print");
  if (end) add(end, () => end.querySelector("img"), () => "night");

  const all = () => prints.forEach(({ print, key }) => (calm.matches ? print.stop() : print.want(key())));
  calm.addEventListener("change", all);
  document.addEventListener("visibilitychange", () => prints.forEach(({ print }) => print.sync()));
  all();
}

// c.ts asks for this file once the page has loaded; the still is already the picture
if (!calm.matches && !saving && "createImageBitmap" in window) {
  if ("requestIdleCallback" in window) requestIdleCallback(begin, { timeout: 2000 });
  else setTimeout(begin, 200);
}
