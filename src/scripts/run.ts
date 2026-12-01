// Prototype C, the podcast row: one episode's audience signal and what was made
// of it. A ridgeline of the signal, the scored moments on a time axis under it,
// four states to step through, and all 26 episodes to pick from.
//
// The figure is built the first time the row is opened, so it is measured while
// it can be seen. Everything is SVG with classes; positions go through the
// CSSOM, so the page passes the site's CSP. The channel is never named and no
// clip's words are shown.

import { eps, fmt } from "./figures";

const NS = "http://www.w3.org/2000/svg";
const svg = (name: string, attrs: Record<string, unknown> = {}, kids: (Node | null)[] = []) => {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, String(v));
  for (const k of kids) if (k) n.append(k);
  return n;
};
const put = (root: Element | null, key: string, text: string) => {
  const n = root?.querySelector(`[data-k="${key}"]`);
  if (n) n.textContent = text;
};
const px = (v: number) => v.toFixed(1);
const clock = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
};

type Cand = (typeof eps)[number]["cands"][number];
const kind = (c: Cand) => (!c.cut ? "left" : c.review === "approved" ? "approved" : "passed");
const count = (ep: (typeof eps)[number]) => ({
  scored: ep.cands.length,
  cut: ep.cands.filter((c) => c.cut).length,
  approved: ep.cands.filter((c) => kind(c) === "approved").length,
  passed: ep.cands.filter((c) => kind(c) === "passed").length,
});

/** Take the jitter out of the signal and scale it to its own peak. */
const soften = (heat: number[]) => {
  const out = heat.map((v, i) => ((heat[i - 1] ?? v) + 2 * v + (heat[i + 1] ?? v)) / 4);
  const max = Math.max(...out, 0.001);
  return out.map((v) => v / max);
};
/** A closed, smooth path through the signal, standing on `base`. */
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

const run = document.getElementById("run");
const plot = document.getElementById("run-plot");
const tip = document.getElementById("run-tip");
const stepsHost = document.getElementById("run-steps");
const strip = document.getElementById("run-eps");
const row = run?.closest("details");

if (run && plot && tip && stepsHost && strip) {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const steps = [...stepsHost.querySelectorAll<HTMLButtonElement>("button")];

  let stage = 3;
  let at = Math.max(0, Math.min(eps.length - 1, +(run.dataset.start ?? 0)));
  let shown = soften(eps[at].heat);
  let geo = { w: 0, top: 0, base: 0 };
  let area: SVGElement | null = null;
  let clip: SVGElement | null = null;
  let tween = 0;
  let seq: number[] = [];
  let drawn = false;
  let last = 0; // the width it was last drawn at

  const fate = (c: Cand) => (stage < 2 ? "" : !c.cut ? "Not cut" : stage < 3 ? "Cut" : c.review === "approved" ? "Approved" : "Turned down");

  /* ---- the four states ------------------------------------------------------ */
  const hideTip = () => {
    tip.hidden = true;
    plot.querySelectorAll(".m.on").forEach((n) => n.classList.remove("on"));
  };
  const stopSeq = () => {
    seq.forEach(clearTimeout);
    seq = [];
  };
  function setStage(s: number, focus = false) {
    stage = Math.max(0, Math.min(3, s));
    run!.classList.toggle("s1", stage >= 1);
    run!.classList.toggle("s2", stage >= 2);
    run!.classList.toggle("s3", stage >= 3);
    steps.forEach((b, i) => {
      b.setAttribute("aria-checked", String(i === stage));
      b.tabIndex = i === stage ? 0 : -1;
    });
    if (focus) steps[stage]?.focus();
    hideTip();
  }
  steps.forEach((b, i) => {
    b.addEventListener("click", () => {
      stopSeq();
      setStage(i);
    });
    b.addEventListener("keydown", (e) => {
      const to = e.key === "ArrowRight" || e.key === "ArrowDown" ? (stage + 1) % 4 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (stage + 3) % 4 : -1;
      if (to < 0) return;
      e.preventDefault();
      stopSeq();
      setStage(to, true);
    });
  });

  /* ---- a moment's readout ---------------------------------------------------- */
  function showTip(g: Element, i: number) {
    if (stage < 1) return;
    const ep = eps[at];
    const c = ep.cands[i];
    plot!.querySelectorAll(".m.on").forEach((n) => n.classList.remove("on"));
    g.classList.add("on");
    put(tip, "score", String(c.score));
    put(tip, "starts", clock(c.s));
    put(tip, "length", `${Math.round(c.e - c.s)} s`);
    put(tip, "state", fate(c));
    tip!.classList.toggle("bare", stage < 2);
    tip!.hidden = false;
    // beside the moment, on whichever side has the room
    const x0 = (c.s / ep.dur) * geo.w, x1 = (c.e / ep.dur) * geo.w;
    const tw = tip!.offsetWidth, gap = 14;
    const x = x1 + gap + tw <= geo.w ? x1 + gap : Math.max(0, x0 - gap - tw);
    tip!.style.setProperty("--x", `${px(x)}px`);
    tip!.style.setProperty("--y", `${px(geo.top + 4)}px`);
  }

  /* ---- the figure -------------------------------------------------------------- */
  function label(ep: (typeof eps)[number]) {
    const n = count(ep);
    const peak = (shown.indexOf(Math.max(...shown)) / (shown.length - 1)) * ep.dur;
    const s = (k: number, one: string) => `${k} ${one}${k === 1 ? "" : "s"}`;
    return `Episode ${at + 1} of ${eps.length}, ${Math.round(ep.dur / 60)} minutes. Audience signal across the episode, strongest near ${clock(peak)}. ${s(n.scored, "moment")} scored, ${n.cut} cut, ${n.approved} approved, ${n.passed} turned down.`;
  }

  function draw() {
    const w = plot!.clientWidth;
    if (!w) return; // the row is shut
    drawn = true;
    last = w;
    const ep = eps[at];
    const small = w < 620;
    // as tall as the room the stylesheet keeps for it, so nothing moves when it arrives
    const h = Math.round(parseFloat(getComputedStyle(plot!).minHeight)) || (small ? 232 : 340);
    const top = 24, lane = 26, axisH = 26;
    const base = h - lane - axisH - 8;
    geo = { w, top, base };
    const d = ridge(shown, w, top, base);

    clip = svg("path", { d });
    area = svg("path", { class: "area", d });

    const slices = svg("g", { class: "slices", "clip-path": "url(#c-ridge)" });
    for (const c of ep.cands) {
      const x0 = (c.s / ep.dur) * w;
      const bw = Math.max(6, ((c.e - c.s) / ep.dur) * w);
      slices.append(svg("rect", { class: `slice ${kind(c)}`, x: px(x0), y: 0, width: px(bw), height: px(base) }));
    }

    // minutes along the bottom, ending on the episode's own length
    const axis = svg("g", { class: "axis" });
    const mins = ep.dur / 60;
    const want = small ? 5 : 11;
    const step = [5, 10, 15, 20, 30].find((s) => mins / s <= want) ?? 30;
    const endLabel = clock(ep.dur);
    for (let m = 0; m < mins; m += step) {
      const x = (m * 60 / ep.dur) * w;
      const text = clock(m * 60);
      if (w - x < (text.length + endLabel.length) * 3.6 + 28) break;
      const t = svg("text", { x: px(x), y: h - 6, "text-anchor": m === 0 ? "start" : "middle" });
      t.textContent = text;
      axis.append(t);
    }
    const end = svg("text", { x: px(w), y: h - 6, "text-anchor": "end" });
    end.textContent = endLabel;
    axis.append(end);

    // the moments, in the order they happen; each one's column reaches halfway to its neighbours
    const order = ep.cands.map((c, i) => ({ c, i })).sort((a, b) => a.c.s - b.c.s);
    const spans = order.map(({ c }) => {
      const x0 = (c.s / ep.dur) * w;
      const bw = Math.max(6, ((c.e - c.s) / ep.dur) * w);
      return { x0, x1: x0 + bw, mid: x0 + bw / 2 };
    });
    // score labels that would touch are nudged apart
    const apart = 15;
    const lx = spans.map((s) => s.mid);
    for (let k = 1; k < lx.length; k++) if (lx[k] - lx[k - 1] < apart) lx[k] = lx[k - 1] + apart;
    for (let k = lx.length - 1; k >= 0; k--) {
      const cap = k === lx.length - 1 ? w - 8 : lx[k + 1] - apart;
      if (lx[k] > cap) lx[k] = cap;
    }
    const reach = 14;
    const ly = base + 8;
    const moments = svg("g", { class: "moments" });
    order.forEach(({ c, i }, k) => {
      const s = spans[k];
      const left = k === 0 ? Math.max(0, s.x0 - reach) : Math.max(s.x0 - reach, (spans[k - 1].x1 + s.x0) / 2);
      const right = k === order.length - 1 ? Math.min(w, s.x1 + reach) : Math.min(s.x1 + reach, (s.x1 + spans[k + 1].x0) / 2);
      const bw = Math.max(4.5, s.x1 - s.x0 - 1.5);
      const what = !c.cut ? "not cut" : c.review === "approved" ? "cut and approved" : "cut and turned down";
      const score = svg("text", { class: "score", x: px(lx[k]), y: 15, "text-anchor": "middle" });
      score.textContent = String(c.score);
      const g = svg("g", { class: `m ${kind(c)}`, tabindex: 0, role: "img", "aria-label": `Moment at ${clock(c.s)}, ${Math.round(c.e - c.s)} seconds, score ${c.score}, ${what}` }, [
        svg("rect", { class: "hit", x: px(left), y: 0, width: px(Math.max(1, right - left)), height: px(ly + lane), rx: 8 }),
        svg("rect", { class: "block", x: px(s.x0 + 0.75), y: ly + 6, width: px(bw), height: lane - 12, rx: px(Math.min(4, bw / 3)) }),
        score,
      ]);
      g.addEventListener("pointerenter", () => showTip(g, i));
      g.addEventListener("focus", () => showTip(g, i));
      g.addEventListener("click", () => showTip(g, i));
      g.addEventListener("pointerleave", (e) => {
        if ((e as PointerEvent).pointerType === "mouse") hideTip();
      });
      g.addEventListener("blur", hideTip);
      moments.append(g);
    });

    const root = svg("svg", { class: "ridge", width: w, height: h, viewBox: `0 0 ${w} ${h}`, role: "group", "aria-label": "One episode" }, [
      svg("defs", {}, [svg("clipPath", { id: "c-ridge" }, [clip])]),
      svg("g", { class: "signal", role: "img", "aria-label": label(ep) }, [
        area,
        slices,
        svg("rect", { class: "lane", x: 0, y: ly, width: w, height: lane, rx: 8 }),
        axis,
      ]),
      moments,
    ]);
    hideTip();
    plot!.querySelector("svg")?.remove();
    plot!.prepend(root);
  }

  /* ---- the episode's own numbers ------------------------------------------------ */
  const facts = () => {
    const ep = eps[at];
    const n = count(ep);
    put(run, "episode", `${at + 1} of ${eps.length}`);
    const f = document.getElementById("run-facts");
    put(f, "length", `${Math.round(ep.dur / 60)} min`);
    put(f, "comments", fmt.format(ep.comments));
    put(f, "stamped", fmt.format(ep.stamped));
    put(f, "words", fmt.format(ep.words));
    const t = document.getElementById("run-tally");
    put(t, "scored", String(n.scored));
    put(t, "cut", String(n.cut));
    put(t, "approved", String(n.approved));
    put(t, "passed", String(n.passed));
  };

  /* ---- all the episodes ---------------------------------------------------------- */
  const picks: HTMLButtonElement[] = [];
  /** Keep the chosen episode in sight where the strip scrolls sideways. */
  const reveal = (smooth = true) => {
    const b = picks[at];
    if (!b || strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollTo({ left: b.offsetLeft - (strip.clientWidth - b.offsetWidth) / 2, behavior: smooth && !still.matches ? "smooth" : "auto" });
  };

  function pick(i: number, focus = false) {
    const next = (i + eps.length) % eps.length;
    if (next === at) return;
    stopSeq();
    at = next;
    picks.forEach((b, k) => {
      b.setAttribute("aria-checked", String(k === at));
      b.tabIndex = k === at ? 0 : -1;
    });
    if (focus) picks[at].focus({ preventScroll: true });
    reveal();
    facts();
    hideTip();
    const from = shown;
    const to = soften(eps[at].heat);
    cancelAnimationFrame(tween);
    if (still.matches || !drawn || !area || !clip || !geo.w) {
      shown = to;
      draw();
      return;
    }
    // the ridge moves from one episode's shape to the next, then the moments are set down
    plot!.querySelectorAll(".moments, .slices, .axis").forEach((n) => n.remove());
    plot!.classList.add("moving");
    const t0 = performance.now(), ms = 260;
    const frame = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      const e = 1 - Math.pow(1 - p, 3);
      shown = from.map((v, k) => v + (to[k] - v) * e);
      const d = ridge(shown, geo.w, geo.top, geo.base);
      area?.setAttribute("d", d);
      clip?.setAttribute("d", d);
      if (p < 1) tween = requestAnimationFrame(frame);
      else {
        shown = to;
        plot!.classList.remove("moving");
        draw();
      }
    };
    tween = requestAnimationFrame(frame);
  }

  eps.forEach((ep, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(i === at));
    b.setAttribute("aria-label", `Episode ${i + 1}, ${Math.round(ep.dur / 60)} minutes`);
    b.tabIndex = i === at ? 0 : -1;
    b.style.setProperty("--d", String(Math.round(ep.dur / 60)));
    b.append(svg("svg", { viewBox: "0 0 100 30", preserveAspectRatio: "none", "aria-hidden": "true" }, [svg("path", { d: ridge(soften(soften(ep.heat)), 100, 2, 30) })]));
    b.addEventListener("click", () => pick(i));
    b.addEventListener("keydown", (e) => {
      const to = e.key === "ArrowRight" || e.key === "ArrowDown" ? at + 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? at - 1 : null;
      if (to == null) return;
      e.preventDefault();
      pick(to, true);
    });
    picks.push(b);
    strip.append(b);
  });
  facts();

  /* ---- the first time the row opens ---------------------------------------------- */
  let begun = false;
  function begin() {
    if (begun || !plot!.clientWidth) return;
    begun = true;
    draw();
    reveal(false);
    if (still.matches) {
      setStage(3);
      return;
    }
    // signal, scored, cut, approved: once through, then it rests
    setStage(0);
    seq = [1, 2, 3].map((s) =>
      window.setTimeout(() => {
        setStage(s);
        if (s === 3) seq = [];
      }, 300 + s * 600),
    );
  }
  row?.addEventListener("toggle", () => {
    if (row.open) begin();
    else if (seq.length) {
      // shut part-way through: it is at rest when it's opened again
      stopSeq();
      setStage(3);
    }
  });
  if (!row || row.open) begin();

  new ResizeObserver(() => {
    const w = plot.clientWidth;
    if (!w || w === last || !begun) return;
    cancelAnimationFrame(tween);
    plot.classList.remove("moving");
    shown = soften(eps[at].heat);
    draw();
    reveal(false);
  }).observe(plot);

  document.addEventListener("pointerdown", (e) => {
    if (!(e.target as Element).closest?.("#run .m")) hideTip();
  });
}
