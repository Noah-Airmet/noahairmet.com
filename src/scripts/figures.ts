// Figures drawn from real records, shared by the prototypes.
// Everything is built as SVG with classes only (no style attributes), so it
// passes the site's CSP and each prototype styles it in its own CSS.
//
//   channel.json  daily views of the clip channel, 30 Oct to 27 Nov 2026
//   signals.json  per-episode audience signal (80 bins), the moments scored,
//                 which were cut and what the reviewer decided
//
// Nothing here names the channel or shows what the clips say.

const NS = "http://www.w3.org/2000/svg";
const el = (name: string, attrs: Record<string, unknown> = {}, kids: (Node | null)[] | Node = []) => {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, String(v));
  for (const k of ([] as (Node | null)[]).concat(kids)) if (k) n.append(k);
  return n;
};
const fmt = new Intl.NumberFormat("en-US");
const day = (iso: string) => new Date(iso + "T12:00:00Z");
const shortDate = (iso: string) => day(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

import channel from "../data/channel.json";
import signals from "../data/signals.json";

type Day = { d: string; views: number; minutes: number; subs: number };
type Cand = { s: number; e: number; score: number; risk: string; cut: boolean; review: string | null };
type Episode = { dur: number; comments: number; stamped: number; words: number; heat: number[]; cands: Cand[] };
const daily = channel.daily as Day[];
const eps = signals as Episode[];
export { channel, eps };

/* ---- daily views ---------------------------------------------------------
   Bars, one a day, with a running total. opts:
     w, h         viewBox size
     cumulative   draw the running total as a line as well
     onScrub(i,d) called as the pointer or the arrow keys move along the days
   Returns { svg, set(i) } where set() moves the mark. */
export interface ScrubDay extends Day { label: string; cum: number; n: number }
export interface DailyOpts { w?: number; h?: number; gap?: number; cumulative?: boolean; start?: number; onScrub?: (i: number, d: ScrubDay) => void }
export function dailyViews(host: Element, opts: DailyOpts = {}) {
  const w = opts.w ?? 640, h = opts.h ?? 220, pad = { l: 0, r: 0, t: 12, b: 22 };
  const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  const max = Math.max(...daily.map((d) => d.views));
  const step = iw / daily.length, bw = Math.max(2, step - (opts.gap ?? 3));
  let run = 0;
  const cum = daily.map((d) => (run += d.views));
  const total = run;

  const svg = el("svg", { viewBox: `0 0 ${w} ${h}`, class: "fig fig-daily", role: "img",
    "aria-label": `Views a day for the channel's first ${daily.length} days: ${fmt.format(total)} in all, the best day ${fmt.format(max)}.` });
  const bars = el("g", { class: "bars" });
  daily.forEach((d, i) => {
    const bh = Math.max(1, (d.views / max) * ih);
    bars.append(el("rect", { class: "bar", "data-i": i, x: (pad.l + i * step + (step - bw) / 2).toFixed(2), y: (pad.t + ih - bh).toFixed(2), width: bw.toFixed(2), height: bh.toFixed(2), rx: Math.min(2, bw / 2) }));
  });
  svg.append(bars);
  if (opts.cumulative) {
    const pts = cum.map((c, i) => `${(pad.l + i * step + step / 2).toFixed(1)},${(pad.t + ih - (c / total) * ih).toFixed(1)}`);
    svg.append(el("polyline", { class: "cum", points: pts.join(" "), fill: "none" }));
  }
  // the axis: first day, each Monday, last day
  const axis = el("g", { class: "axis" });
  daily.forEach((d, i) => {
    const dt = day(d.d);
    if (i === 0 || i === daily.length - 1 || dt.getUTCDay() === 1) {
      const t = el("text", { x: (pad.l + i * step + step / 2).toFixed(1), y: h - 5, "text-anchor": i === 0 ? "start" : i === daily.length - 1 ? "end" : "middle" });
      t.textContent = shortDate(d.d);
      axis.append(t);
    }
  });
  svg.append(axis);
  const mark = el("line", { class: "mark", y1: pad.t - 6, y2: pad.t + ih, x1: 0, x2: 0 });
  svg.append(mark);
  host.replaceChildren(svg);

  const set = (i: number) => {
    i = Math.max(0, Math.min(daily.length - 1, i));
    const x = pad.l + i * step + step / 2;
    mark.setAttribute("x1", String(x)); mark.setAttribute("x2", String(x));
    bars.querySelectorAll(".bar").forEach((b, j) => b.classList.toggle("on", j === i));
    svg.dataset.i = String(i);
    opts.onScrub?.(i, { ...daily[i], label: shortDate(daily[i].d), cum: cum[i], n: i + 1 });
  };
  const at = (e: PointerEvent) => {
    const r = svg.getBoundingClientRect();
    set(Math.floor(((e.clientX - r.left) / r.width) * w / step));
  };
  svg.addEventListener("pointermove", at);
  svg.addEventListener("pointerdown", at);
  svg.setAttribute("tabindex", "0");
  svg.addEventListener("keydown", (e: KeyboardEvent) => {
    const i = +(svg.dataset.i ?? daily.length - 1);
    if (e.key === "ArrowLeft") { set(i - 1); e.preventDefault(); }
    if (e.key === "ArrowRight") { set(i + 1); e.preventDefault(); }
  });
  set(opts.start ?? daily.length - 1);
  return { svg, set, daily, cum, total, max };
}

/* ---- one episode's signal and the moments picked from it -------------------
   The curve is where the audience pointed (timestamps typed in comments,
   binned); the blocks under it are the moments the model scored, drawn solid
   when they were cut and outlined when they weren't. opts: w, h, index. */
export function signal(host: Element, opts: { w?: number; h?: number; index?: number } = {}) {
  const ep = eps[opts.index ?? 0];
  const w = opts.w ?? 640, h = opts.h ?? 150, base = h - 30, top = 8;
  const n = ep.heat.length, max = Math.max(...ep.heat, 0.001);
  const x = (i: number) => (i / (n - 1)) * w;
  const y = (v: number) => base - (v / max) * (base - top);
  // a smooth-ish area through the bins
  let d = `M0,${base}`;
  ep.heat.forEach((v, i) => {
    const px = x(i), py = y(v);
    if (i === 0) d += ` L${px.toFixed(1)},${py.toFixed(1)}`;
    else {
      const mx = (x(i - 1) + px) / 2;
      d += ` C${mx.toFixed(1)},${y(ep.heat[i - 1]).toFixed(1)} ${mx.toFixed(1)},${py.toFixed(1)} ${px.toFixed(1)},${py.toFixed(1)}`;
    }
  });
  d += ` L${w},${base} Z`;
  const mins = Math.round(ep.dur / 60);
  const svg = el("svg", { viewBox: `0 0 ${w} ${h}`, class: "fig fig-signal", role: "img",
    "aria-label": `One ${mins}-minute episode: where ${ep.stamped} viewers' timestamps fell, and the ${ep.cands.length} moments scored from it.` });
  svg.append(el("path", { class: "heat", d }));
  svg.append(el("line", { class: "base", x1: 0, x2: w, y1: base, y2: base }));
  const g = el("g", { class: "cands" });
  ep.cands.forEach((c, i) => {
    const x0 = (c.s / ep.dur) * w, x1 = (c.e / ep.dur) * w;
    const r = el("rect", { class: `cand ${c.cut ? "cut" : "left"} ${c.review ?? ""}`, "data-i": i, "data-score": c.score, x: x0.toFixed(1), y: base + 7, width: Math.max(5, x1 - x0).toFixed(1), height: 12, rx: 2 });
    g.append(r);
    // a hairline from the moment up into the curve
    g.append(el("line", { class: `drop ${c.cut ? "cut" : "left"}`, x1: ((x0 + x1) / 2).toFixed(1), x2: ((x0 + x1) / 2).toFixed(1), y1: top, y2: base + 7 }));
  });
  svg.append(g);
  host.replaceChildren(svg);
  return { svg, ep, mins };
}

/* ---- the funnel, as plain numbers ----------------------------------------- */
export function funnel() {
  const { pipeline, reviews } = channel;
  const cands = eps.flatMap((e) => e.cands);
  return {
    episodes: pipeline.episodes,
    hours: pipeline.audio_hours,
    words: pipeline.words,
    comments: pipeline.comments,
    scored: cands.length,
    cut: cands.filter((c) => c.cut).length,
    approved: cands.filter((c) => c.review === "approved").length,
    passed: cands.filter((c) => c.review === "passed").length,
    allApproved: reviews.approved,
    allPassed: reviews.passed,
  };
}

export { fmt, shortDate };
