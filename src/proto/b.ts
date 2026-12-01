// Prototype B, "The run". Three figures drawn at the size they are shown (so
// type and strokes stay the size the stylesheet gives them):
//
//   the plot    one episode's audience signal and the moments scored from it,
//               stepped through Signal, Scored, Cut, Approved
//   the strip   all 26 episodes end to end, each as wide as it is long
//   the days    views a day for the channel's first 29 days
//
// and the cited page in the research figure. Colour and state live in b.css;
// this file only draws shapes, sets classes and writes values.

import { channel, eps, fmt } from "./figures";
import { research } from "./copy";

const NS = "http://www.w3.org/2000/svg";
type Kid = Node | null;
const svg = (name: string, attrs: Record<string, unknown> = {}, kids: Kid[] = []) => {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, String(v));
  for (const k of kids) if (k) n.append(k);
  return n;
};
const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
const put = (root: ParentNode | null, key: string, text: string) => {
  const n = root?.querySelector(`[data-k="${key}"]`);
  if (n) n.textContent = text;
};
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const px = (v: number) => v.toFixed(1);
// 12 Nov, as the copy writes its dates
const dayMonth = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const clock = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
};

/* The comment timestamps are sparse, so a lone bin gets a little shoulder
   before it is drawn. The heights are for looking at, not reading off. */
const soften = (heat: number[]) => {
  const out = heat.map((v, i) => ((heat[i - 1] ?? v) + 2 * v + (heat[i + 1] ?? v)) / 4);
  const max = Math.max(...out, 0.001);
  return out.map((v) => v / max);
};
const ridge = (heat: number[], w: number, top: number, base: number) => {
  const n = heat.length;
  const x = (i: number) => (i / (n - 1)) * w;
  const y = (v: number) => base - v * (base - top);
  let d = `M0,${px(base)} L0,${px(y(heat[0]))}`;
  for (let i = 1; i < n; i++) {
    const mx = (x(i - 1) + x(i)) / 2;
    d += ` C${px(mx)},${px(y(heat[i - 1]))} ${px(mx)},${px(y(heat[i]))} ${px(x(i))},${px(y(heat[i]))}`;
  }
  return `${d} L${px(w)},${px(base)} Z`;
};

/* ==== the plot ============================================================ */

const run = $("#run");
const plot = $("#plot");
const tip = $("#tip");
const steps = [...document.querySelectorAll<HTMLButtonElement>("#steps button")];
const strip = $("#strip");

let stage = 3;
let at = Number(run?.dataset.start ?? 0);
let shown = soften(eps[at].heat); // the heights on screen now
let geo = { w: 0, top: 0, base: 0 };
let area: SVGElement | null = null;
let clip: SVGElement | null = null;
let tween = 0;

const kind = (c: (typeof eps)[number]["cands"][number]) => (!c.cut ? "left" : c.review === "approved" ? "approved" : "passed");
const fate = (c: (typeof eps)[number]["cands"][number]) =>
  stage < 2 ? "" : !c.cut ? "Not cut" : stage < 3 ? "Cut" : c.review === "approved" ? "Approved" : "Turned down";

function setStage(s: number, focus = false) {
  stage = Math.max(0, Math.min(3, s));
  run?.classList.toggle("s1", stage >= 1);
  run?.classList.toggle("s2", stage >= 2);
  run?.classList.toggle("s3", stage >= 3);
  steps.forEach((b, i) => {
    b.setAttribute("aria-checked", String(i === stage));
    b.tabIndex = i === stage ? 0 : -1;
  });
  if (focus) steps[stage]?.focus();
  hideTip();
}

function hideTip() {
  if (tip) tip.hidden = true;
  plot?.querySelectorAll(".m.on").forEach((m) => m.classList.remove("on"));
}

function showTip(g: SVGGElement, i: number) {
  if (!tip || !plot || stage < 1) return;
  const c = eps[at].cands[i];
  plot.querySelectorAll(".m.on").forEach((m) => m.classList.remove("on"));
  g.classList.add("on");
  put(tip, "score", String(c.score));
  put(tip, "starts", clock(c.s));
  put(tip, "length", `${Math.round(c.e - c.s)} s`);
  put(tip, "state", fate(c));
  tip.classList.toggle("bare", stage < 2);
  tip.hidden = false;
  // beside the moment, on whichever side has room
  const x0 = (c.s / eps[at].dur) * geo.w, x1 = (c.e / eps[at].dur) * geo.w;
  const tw = tip.offsetWidth, gap = 10;
  const left = x1 + gap + tw <= geo.w ? x1 + gap : Math.max(0, x0 - gap - tw);
  tip.style.setProperty("--x", `${px(left)}px`);
  tip.style.setProperty("--y", `${geo.top + 6}px`);
}

function draw() {
  if (!plot) return;
  const ep = eps[at];
  const w = plot.clientWidth;
  if (!w) return;
  const phone = w < 620;
  const h = phone ? 236 : 376;
  const top = 26, lane = 26, axis = 26;
  const base = h - lane - axis - 8;
  geo = { w, top, base };
  const d = ridge(shown, w, top, base);
  const approved = ep.cands.filter((c) => c.review === "approved").length;

  const root = svg("svg", {
    class: "ridge", width: w, height: h, viewBox: `0 0 ${w} ${h}`, role: "group",
    "aria-label": `Episode ${at + 1} of ${eps.length}, ${Math.round(ep.dur / 60)} minutes: where ${ep.stamped} comment timestamps fell, the ${ep.cands.length} moments scored from it, and the ${approved} that were approved.`,
  });
  clip = svg("path", { d });
  root.append(svg("defs", {}, [svg("clipPath", { id: "b-ridge" }, [clip])]));
  area = svg("path", { class: "area", d });
  root.append(area);

  // each moment's slice of the ridge
  const slices = svg("g", { class: "slices", "clip-path": "url(#b-ridge)" });
  const span = (c: { s: number; e: number }) => {
    const x0 = (c.s / ep.dur) * w;
    return { x0, bw: Math.max(6, ((c.e - c.s) / ep.dur) * w) };
  };
  ep.cands.forEach((c) => {
    const { x0, bw } = span(c);
    slices.append(svg("rect", { class: `slice ${kind(c)}`, x: px(x0), y: 0, width: px(bw), height: base }));
  });
  root.append(slices);

  // the lane the moments sit in, and the clock under it
  const ly = base + 8;
  root.append(svg("rect", { class: "lane", x: 0, y: ly, width: w, height: lane, rx: 8 }));
  const mins = ep.dur / 60;
  const want = phone ? 5 : 11;
  const every = [5, 10, 15, 20, 30].find((s) => mins / s <= want) ?? 30;
  const ax = svg("g", { class: "axis" });
  for (let m = 0; m <= mins; m += every) {
    const x = (m * 60 / ep.dur) * w;
    if (m > 0 && w - x < (clock(m * 60).length + clock(ep.dur).length) * 3.4 + 18) break; // leave the end for the length
    const t = svg("text", { x: px(x), y: h - 6, "text-anchor": m === 0 ? "start" : "middle" });
    t.textContent = clock(m * 60);
    ax.append(t);
  }
  const end = svg("text", { x: w, y: h - 6, "text-anchor": "end" });
  end.textContent = clock(ep.dur);
  ax.append(end);
  root.append(ax);

  // In time order, so each moment's column stops halfway to its neighbour and
  // two scores side by side are nudged apart rather than printed on each other.
  const order = ep.cands.map((c, i) => ({ i, ...span(c) })).sort((a, b) => a.x0 - b.x0);
  const reach = 14, apart = 13;
  const col = new Map<number, { l: number; r: number; sx: number }>();
  order.forEach((o, j) => {
    const prev = order[j - 1], next = order[j + 1];
    const l = Math.max(0, o.x0 - reach, prev ? (prev.x0 + prev.bw + o.x0) / 2 : -Infinity);
    const r = Math.min(w, o.x0 + o.bw + reach, next ? (o.x0 + o.bw + next.x0) / 2 : Infinity);
    col.set(o.i, { l, r, sx: o.x0 + o.bw / 2 });
  });
  for (let j = 1; j < order.length; j++) {
    const a = col.get(order[j - 1].i)!, b = col.get(order[j].i)!;
    if (b.sx - a.sx < apart) {
      const mid = (a.sx + b.sx) / 2;
      a.sx = mid - apart / 2;
      b.sx = mid + apart / 2;
    }
  }

  const ms = svg("g", { class: "moments" });
  order.forEach(({ i }) => {
    const c = ep.cands[i];
    const { x0, bw } = span(c);
    const { l, r, sx } = col.get(i)!;
    const k = kind(c);
    const label = `Moment at ${clock(c.s)}, ${Math.round(c.e - c.s)} seconds, score ${c.score}, ${!c.cut ? "not cut" : c.review === "approved" ? "cut and approved" : "cut and turned down"}`;
    const score = svg("text", { class: "score", x: px(sx), y: 15, "text-anchor": "middle" });
    score.textContent = String(c.score);
    const g = svg("g", { class: `m ${k}`, tabindex: 0, role: "img", "aria-label": label }, [
      svg("rect", { class: "hit", x: px(l), y: 0, width: px(r - l), height: ly + lane }),
      svg("rect", { class: "block", x: px(x0 + 0.75), y: ly + 6, width: px(Math.max(4.5, bw - 1.5)), height: lane - 12, rx: 4 }),
      score,
    ]) as SVGGElement;
    g.addEventListener("pointerenter", () => showTip(g, i));
    g.addEventListener("pointerleave", (e) => { if ((e as PointerEvent).pointerType === "mouse") hideTip(); });
    g.addEventListener("focus", () => showTip(g, i));
    g.addEventListener("blur", hideTip);
    g.addEventListener("click", () => showTip(g, i));
    ms.append(g);
  });
  root.append(ms);

  plot.querySelector("svg")?.remove();
  plot.prepend(root);
  hideTip();
}

function facts() {
  const ep = eps[at];
  const f = $("#facts"), t = $("#tally");
  put(f, "episode", `${at + 1} of ${eps.length}`);
  put(f, "length", `${Math.round(ep.dur / 60)} min`);
  put(f, "comments", fmt.format(ep.comments));
  put(f, "stamped", fmt.format(ep.stamped));
  put(f, "words", fmt.format(ep.words));
  put(t, "scored", String(ep.cands.length));
  put(t, "cut", String(ep.cands.filter((c) => c.cut).length));
  put(t, "approved", String(ep.cands.filter((c) => c.review === "approved").length));
  put(t, "passed", String(ep.cands.filter((c) => c.review === "passed").length));
  document.querySelectorAll<HTMLElement>("#units .col").forEach((c, i) => c.classList.toggle("on", i === at));
}

function pick(i: number, focus = false) {
  i = (i + eps.length) % eps.length;
  if (i === at) return;
  const from = shown.slice(), to = soften(eps[i].heat);
  at = i;
  cells.forEach((b, j) => {
    b.setAttribute("aria-checked", String(j === at));
    b.tabIndex = j === at ? 0 : -1;
  });
  if (focus) cells[at]?.focus();
  reveal(!still);
  facts();
  cancelAnimationFrame(tween);
  if (still || !area || !clip) {
    shown = to;
    return draw();
  }
  // the ridge moves to the new episode's shape, then its moments come in
  plot?.classList.add("moving");
  hideTip();
  const t0 = performance.now(), dur = 260;
  const frame = (now: number) => {
    const p = Math.min(1, (now - t0) / dur);
    const e = 1 - Math.pow(1 - p, 3);
    shown = from.map((v, k) => v + (to[k] - v) * e);
    const d = ridge(shown, geo.w, geo.top, geo.base);
    area?.setAttribute("d", d);
    clip?.setAttribute("d", d);
    if (p < 1) tween = requestAnimationFrame(frame);
    else {
      draw();
      requestAnimationFrame(() => plot?.classList.remove("moving"));
    }
  };
  plot?.querySelectorAll(".moments, .slices, .axis").forEach((n) => n.remove());
  tween = requestAnimationFrame(frame);
}

/* the strip: every episode, as wide as it is long */
const cells: HTMLButtonElement[] = [];
/** On a phone the strip is a row to swipe: bring the chosen episode into it. */
function reveal(smooth: boolean) {
  const b = cells[at];
  if (!strip || !b || strip.scrollWidth <= strip.clientWidth) return;
  strip.scrollTo({ left: b.offsetLeft - (strip.clientWidth - b.offsetWidth) / 2, behavior: smooth ? "smooth" : "auto" });
}
if (strip) {
  eps.forEach((ep, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(i === at));
    b.setAttribute("aria-label", `Episode ${i + 1}, ${Math.round(ep.dur / 60)} minutes`);
    b.tabIndex = i === at ? 0 : -1;
    b.style.setProperty("--d", String(Math.round(ep.dur / 60)));
    b.append(svg("svg", { viewBox: "0 0 100 30", preserveAspectRatio: "none", "aria-hidden": "true" }, [
      svg("path", { d: ridge(soften(soften(ep.heat)), 100, 2, 30) }),
    ]));
    b.addEventListener("click", () => pick(i));
    b.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown") { pick(at + 1, true); e.preventDefault(); }
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") { pick(at - 1, true); e.preventDefault(); }
    });
    cells.push(b);
    strip.append(b);
  });
}

/* the stages: a radio group, and once through on arrival */
let seq: number[] = [];
const stopSeq = () => { seq.forEach(clearTimeout); seq = []; };
steps.forEach((b, i) => {
  b.addEventListener("click", () => { stopSeq(); setStage(i); });
  b.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { stopSeq(); setStage((stage + 1) % 4, true); e.preventDefault(); }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") { stopSeq(); setStage((stage + 3) % 4, true); e.preventDefault(); }
  });
});

if (plot) {
  facts();
  draw();
  reveal(false);
  let last = plot.clientWidth;
  new ResizeObserver(() => {
    if (plot.clientWidth !== last) { last = plot.clientWidth; draw(); }
  }).observe(plot);
  document.addEventListener("pointerdown", (e) => {
    if (!(e.target as Element).closest?.(".m")) hideTip();
  });
  if (still) setStage(3);
  else {
    setStage(0);
    seq = [1, 2, 3].map((s) => window.setTimeout(() => setStage(s), 500 + s * 700));
  }
}

/* ==== the days ============================================================ */

type Day = { d: string; views: number };
const daily = channel.daily as Day[];
const days = $("#days");
const scrub = $("#scrub");
const dip = $("#dip");
// 14 to 19 November: the queue had run dry
const DIP: [string, string] = ["2026-11-14", "2026-11-19"];

let dayAt = daily.length - 1;
function drawDays() {
  if (!days) return;
  const w = days.clientWidth;
  if (!w) return;
  const phone = w < 620;
  const h = phone ? 250 : 320;
  const head = phone ? 10 : 62, axis = 26;
  const ih = h - head - axis;
  const max = Math.max(...daily.map((d) => d.views));
  const step = w / daily.length;
  const bw = Math.max(3, step - (phone ? 3 : 6));
  let sum = 0;
  const cum = daily.map((d) => (sum += d.views));
  const d0 = daily.findIndex((d) => d.d === DIP[0]), d1 = daily.findIndex((d) => d.d === DIP[1]);

  const root = svg("svg", {
    class: "bars", width: w, height: h, viewBox: `0 0 ${w} ${h}`, role: "img", tabindex: 0,
    "aria-label": `Views a day from ${dayMonth(daily[0].d)} to ${dayMonth(daily[daily.length - 1].d)}: ${fmt.format(sum)} in all, the best day ${fmt.format(max)}, with six low days from 14 to 19 November when nothing was approved.`,
  });
  // the quiet week, as a tone behind its days
  root.append(svg("rect", { class: "quiet", x: px(d0 * step), y: 0, width: px((d1 - d0 + 1) * step), height: h - axis, rx: 8 }));
  const g = svg("g");
  daily.forEach((d, i) => {
    const bh = Math.max(2, (d.views / max) * ih);
    g.append(svg("rect", { class: "day", x: px(i * step + (step - bw) / 2), y: px(head + ih - bh), width: px(bw), height: px(bh), rx: Math.min(4, bw / 2) }));
  });
  root.append(g);
  const ax = svg("g", { class: "axis" });
  daily.forEach((d, i) => {
    const monday = new Date(d.d + "T12:00:00Z").getUTCDay() === 1;
    if (i !== 0 && i !== daily.length - 1 && !monday) return;
    if (phone && monday && (i < 4 || i > daily.length - 5)) return;
    const t = svg("text", { x: px(i === 0 ? 0 : i === daily.length - 1 ? w : i * step + step / 2), y: h - 6, "text-anchor": i === 0 ? "start" : i === daily.length - 1 ? "end" : "middle" });
    t.textContent = dayMonth(d.d);
    ax.append(t);
  });
  root.append(ax);
  days.querySelector("svg")?.remove();
  days.append(root);

  // the note sits in the space the quiet week leaves, inside its tone
  if (dip) {
    dip.style.setProperty("--x", `${px(d0 * step + 12)}px`);
    dip.style.setProperty("--w", `${px((d1 - d0 + 1) * step - 24)}px`);
  }

  const bars = [...g.querySelectorAll(".day")];
  const set = (i: number) => {
    i = Math.max(0, Math.min(daily.length - 1, i));
    bars.forEach((b, j) => b.classList.toggle("on", j === i));
    root.dataset.i = String(i);
    dayAt = i;
    put(scrub, "day", dayMonth(daily[i].d));
    put(scrub, "views", fmt.format(daily[i].views));
    put(scrub, "total", fmt.format(cum[i]));
  };
  const from = (e: PointerEvent) => set(Math.floor((e.clientX - root.getBoundingClientRect().left) / step));
  root.addEventListener("pointermove", from);
  root.addEventListener("pointerdown", from);
  root.addEventListener("keydown", (e) => {
    const i = Number(root.dataset.i ?? daily.length - 1);
    if (e.key === "ArrowLeft") { set(i - 1); e.preventDefault(); }
    if (e.key === "ArrowRight") { set(i + 1); e.preventDefault(); }
  });
  set(dayAt);
}
if (days) {
  drawDays();
  let last = days.clientWidth;
  new ResizeObserver(() => {
    if (days.clientWidth !== last) { last = days.clientWidth; drawDays(); }
  }).observe(days);
}

/* ==== the cited page ====================================================== */

const page = $<HTMLAnchorElement>("#page");
const pageIn = $("#page-in");
const pageImg = $<HTMLImageElement>("#page-img");
const askButtons = [...document.querySelectorAll<HTMLButtonElement>("#asks button")];
let asked = 0;

/** Move the page so the quoted words are in view and lay the highlight on them. */
function place() {
  if (!page || !pageIn) return;
  const a = research.asks[asked];
  const w = pageIn.clientWidth;
  if (!w) return;
  const h = w * (a.page.h / a.page.w), view = page.clientHeight;
  const boxes = a.page.hl;
  const top = Math.min(...boxes.map((b) => b[1])) * h;
  const bottom = Math.max(...boxes.map((b) => b[1] + b[3])) * h;
  const y = Math.max(0, Math.min(h - view, (top + bottom) / 2 - view * 0.45));
  pageIn.style.setProperty("--y", `${(-y).toFixed(1)}px`);
  pageIn.querySelectorAll(".hl").forEach((n) => n.remove());
  for (const [bx, by, bw, bh] of boxes) {
    const m = document.createElement("span");
    m.className = "hl";
    m.style.setProperty("--l", `${(bx * 100).toFixed(2)}%`);
    m.style.setProperty("--t", `${(by * 100).toFixed(2)}%`);
    m.style.setProperty("--w", `${(bw * 100).toFixed(2)}%`);
    m.style.setProperty("--h", `${(bh * 100).toFixed(2)}%`);
    pageIn.append(m);
  }
}

function ask(i: number, focus = false) {
  asked = (i + askButtons.length) % askButtons.length;
  const a = research.asks[asked];
  askButtons.forEach((b, j) => {
    b.setAttribute("aria-checked", String(j === asked));
    b.tabIndex = j === asked ? 0 : -1;
  });
  if (focus) askButtons[asked]?.focus();
  const q = $("#quote");
  put(q, "lead", a.lead);
  put(q, "quote", `“${a.quote}”`);
  put(document, "source", a.source);
  if (!page || !pageImg || !pageIn) return;
  page.href = a.href;
  page.setAttribute("aria-label", `${a.source}: open the cited page`);
  if (pageImg.getAttribute("src") === a.page.img) return place();
  pageIn.classList.add("swap");
  pageIn.querySelectorAll(".hl").forEach((n) => n.remove());
  pageImg.onload = () => {
    place();
    pageIn.classList.remove("swap");
  };
  pageImg.alt = `${a.title}, the cited page`;
  pageImg.width = a.page.w;
  pageImg.height = a.page.h;
  pageImg.src = a.page.img;
}

askButtons.forEach((b, i) => {
  b.addEventListener("click", () => ask(i));
  b.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowRight") { ask(asked + 1, true); e.preventDefault(); }
    if (e.key === "ArrowUp" || e.key === "ArrowLeft") { ask(asked - 1, true); e.preventDefault(); }
  });
});
if (page && pageImg) {
  if (pageImg.complete) place();
  else pageImg.addEventListener("load", place, { once: true });
  new ResizeObserver(place).observe(page);
}
