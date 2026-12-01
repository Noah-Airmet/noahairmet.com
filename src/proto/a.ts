// Prototype A, "Receipts": the claims in the prose and the one window that
// shows where each came from. Positions go through CSSOM (the CSP allows no
// style attributes in the markup).
import { dailyViews, signal, eps, fmt } from "./figures";
import { research, prints } from "./copy";

const $ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

const win = $("#win");
if (win) start(win);

function start(win: HTMLElement) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const wide = matchMedia("(min-width: 760px)");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");

  /* ---- the receipts ---------------------------------------------------------- */
  const panels = new Map<string, HTMLElement>();
  win.querySelectorAll<HTMLElement>(".rc").forEach((p) => {
    panels.set(p.dataset.rc ?? "", p);
    p.hidden = false;
  });
  win.classList.add("js");

  // what a receipt does when a claim opens it with an argument
  const open: Record<string, (arg?: string) => void> = {
    ledger(arg) {
      document.querySelectorAll("#ledger li").forEach((li, i) => li.classList.toggle("on", arg != null && i === +arg));
    },
    print(arg) {
      const pictures = [...document.querySelectorAll<HTMLElement>("#print-stack picture")];
      const i = clamp(+(arg ?? 0), 0, pictures.length - 1);
      pictures.forEach((p, j) => p.classList.toggle("off", j !== i));
      const title = $("#print-title");
      if (title) title.textContent = pictures[i].dataset.title ?? [prints.arches, prints.castleton][i].caption;
    },
  };

  let shown = "";
  function show(id: string, arg?: string) {
    if (!panels.has(id)) return;
    if (id !== shown) {
      panels.forEach((p, k) => {
        p.classList.toggle("on", k === id);
        p.inert = k !== id;
      });
      shown = id;
    }
    open[id]?.(arg);
  }

  /* ---- the claims --------------------------------------------------------------- */
  const claims = [...document.querySelectorAll<HTMLAnchorElement>(".claim")];
  const paras = [...document.querySelectorAll<HTMLElement>("[data-para]")];
  const picked = new Map<HTMLElement, HTMLAnchorElement>();

  function make(claim: HTMLAnchorElement) {
    claims.forEach((c) => c.setAttribute("aria-pressed", String(c === claim)));
    show(claim.dataset.rc ?? "", claim.dataset.arg);
  }
  const firstOf = (para: HTMLElement) =>
    picked.get(para) ??
    para.querySelector<HTMLAnchorElement>(".claim") ??
    claims.find((c) => c.dataset.rc === para.dataset.default) ??
    null;

  claims.forEach((claim) => {
    claim.addEventListener("click", (e) => {
      e.preventDefault();
      const para = claim.closest<HTMLElement>("[data-para]");
      if (para) picked.set(para, claim);
      make(claim);
    });
    // a link by markup, a button by role: Space presses it too
    claim.addEventListener("keydown", (e) => {
      if (e.key === " ") {
        e.preventDefault();
        claim.click();
      }
    });
  });

  // The paragraph lying across the reading line makes its first claim current.
  // The last one can never reach that line, so the end of the page stands in.
  let watch: IntersectionObserver | null = null;
  let atLine: HTMLElement | null = null;
  let atEnd = false;
  addEventListener(
    "scroll",
    () => {
      const end = innerHeight + scrollY >= document.documentElement.scrollHeight - 2 && scrollY > 0;
      if (end === atEnd) return;
      atEnd = end;
      const para = end ? paras[paras.length - 1] : atLine;
      const claim = para && firstOf(para);
      if (claim) make(claim);
    },
    { passive: true },
  );
  function watchParas() {
    watch?.disconnect();
    const vh = innerHeight;
    // the middle of the screen, or of what's left under the window on a phone
    const line = Math.round(wide.matches ? vh * 0.5 : vh * 0.42 + (vh * 0.58) / 2);
    watch = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).pop();
        if (!hit) return;
        atLine = hit.target as HTMLElement;
        if (atEnd) return;
        const claim = firstOf(atLine);
        if (claim) make(claim);
      },
      { rootMargin: `-${line}px 0px -${Math.max(0, vh - line - 1)}px 0px` },
    );
    paras.forEach((p) => watch!.observe(p));
  }

  /* ---- views a day ----------------------------------------------------------------- */
  const size = (host: Element) => {
    const r = host.getBoundingClientRect();
    return { w: Math.max(200, Math.round(r.width)), h: Math.max(90, Math.round(r.height)) };
  };

  // On a narrow chart the first and last dates crowd the Mondays next to them.
  function thinAxis(svg: SVGSVGElement) {
    const labels = [...svg.querySelectorAll<SVGTextElement>(".axis text")];
    if (labels.length < 3) return;
    const box = (t: SVGTextElement) => t.getBBox();
    const a = box(labels[0]);
    const z = box(labels[labels.length - 1]);
    for (const t of labels.slice(1, -1)) {
      const b = box(t);
      if (b.x < a.x + a.width + 8 || b.x + b.width > z.x - 8) t.remove();
    }
  }

  function drawViews() {
    const host = $("#views-chart");
    const read = $("#views-read");
    if (!host || !read) return;
    const { w, h } = size(host);
    const put = (k: string, v: string) => {
      const dd = read.querySelector(`[data-k="${k}"]`);
      if (dd) dd.textContent = v;
    };
    const chart = dailyViews(host, {
      w,
      h,
      gap: w < 400 ? 2 : 4,
      cumulative: true,
      onScrub: (_i, d) => {
        put("label", d.label);
        put("views", fmt.format(d.views));
        put("cum", fmt.format(d.cum));
      },
    });
    thinAxis(chart.svg as SVGSVGElement);
  }

  /* ---- the week the queue ran dry ---------------------------------------------------- */
  const DIP = ["2026-11-14", "2026-11-19"];
  function drawDip() {
    const host = $("#dip-chart");
    if (!host) return;
    const { w, h } = size(host);
    const { svg, daily } = dailyViews(host, { w, h, gap: w < 400 ? 2 : 4 });
    svg.removeAttribute("tabindex");
    thinAxis(svg as SVGSVGElement);
    const idx = daily.map((d, i) => (d.d >= DIP[0] && d.d <= DIP[1] ? i : -1)).filter((i) => i >= 0);
    const bars = [...svg.querySelectorAll<SVGRectElement>(".bar")];
    idx.forEach((i) => bars[i]?.classList.add("dip"));
    const a = bars[idx[0]];
    const b = bars[idx[idx.length - 1]];
    if (a && b) {
      const step = w / daily.length;
      const x0 = +a.getAttribute("x")! - (step - +a.getAttribute("width")!) / 2;
      const x1 = +b.getAttribute("x")! + +b.getAttribute("width")! + (step - +b.getAttribute("width")!) / 2;
      const band = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      band.setAttribute("class", "band");
      band.setAttribute("x", x0.toFixed(1));
      band.setAttribute("y", "0");
      band.setAttribute("width", (x1 - x0).toFixed(1));
      band.setAttribute("height", String(h - 22));
      band.setAttribute("rx", "4");
      svg.prepend(band);
    }
    svg.setAttribute(
      "aria-label",
      "Views a day: six days in mid-November sit far below the weeks either side of them.",
    );
    const mean = (xs: number[]) => fmt.format(Math.round(xs.reduce((s, v) => s + v, 0) / Math.max(1, xs.length)));
    const views = daily.map((d) => d.views);
    const first = idx[0];
    const last = idx[idx.length - 1];
    const set = (id: string, v: string) => {
      const n = $(id);
      if (n) n.textContent = v;
    };
    set("#dip-in", mean(idx.map((i) => views[i])));
    set("#dip-before", mean(views.slice(Math.max(0, first - 7), first)));
    set("#dip-after", mean(views.slice(last + 1, last + 8)));
  }

  /* ---- one episode's signal --------------------------------------------------------- */
  let ep = 15;
  function drawSignal() {
    const host = $("#sig-chart");
    const read = $("#sig-read");
    if (!host || !read) return;
    const { w, h } = size(host);
    const { ep: e, mins } = signal(host, { w, h, index: ep });
    const put = (k: string, v: string | number) => {
      const dd = read.querySelector(`[data-k="${k}"]`);
      if (dd) dd.textContent = String(v);
    };
    put("mins", mins);
    put("comments", fmt.format(e.comments));
    put("scored", e.cands.length);
    put("cut", e.cands.filter((c) => c.cut).length);
    put("approved", e.cands.filter((c) => c.review === "approved").length);
    const n = $("#sig-n");
    if (n) n.textContent = `Episode ${ep + 1} of ${eps.length}`;
    minis.forEach((m, i) => m.setAttribute("aria-pressed", String(i === ep)));
  }
  // every episode's curve, small, to pick from
  const NS = "http://www.w3.org/2000/svg";
  const minis = eps.map((e, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mini";
    b.setAttribute("aria-label", `Episode ${i + 1}`);
    const max = Math.max(...e.heat, 0.001);
    const pts = e.heat.map((v, j) => `${j},${(20 - (v / max) * 19).toFixed(1)}`).join(" ");
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${e.heat.length - 1} 20`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    const poly = document.createElementNS(NS, "polygon");
    poly.setAttribute("points", `0,20 ${pts} ${e.heat.length - 1},20`);
    svg.append(poly);
    b.append(svg);
    b.addEventListener("click", () => {
      ep = i;
      drawSignal();
    });
    return b;
  });
  $("#sig-minis")?.append(...minis);
  const turnEp = (by: number) => {
    ep = (ep + by + eps.length) % eps.length;
    drawSignal();
  };
  $("#sig-prev")?.addEventListener("click", () => turnEp(-1));
  $("#sig-next")?.addEventListener("click", () => turnEp(1));

  /* ---- a cited answer and its page ---------------------------------------------------- */
  const asks = research.asks;
  let ask = 0;
  const pg = $<HTMLAnchorElement>("#pg");
  const inner = $("#pg-in");
  const img = $<HTMLImageElement>("#pg-img");

  // Bring the page up so the quoted words sit in view, as wide as they'll go.
  function place() {
    if (!pg || !inner) return;
    const a = asks[ask];
    const boxes = a.page.hl;
    const view = pg.getBoundingClientRect();
    if (!view.width || !view.height) return;
    const x0 = Math.min(...boxes.map((b) => b[0]));
    const x1 = Math.max(...boxes.map((b) => b[0] + b[2]));
    const y0 = Math.min(...boxes.map((b) => b[1]));
    const y1 = Math.max(...boxes.map((b) => b[1] + b[3]));
    // a small frame can't hold the whole line and stay legible: start at its left edge
    const small = view.width < 420;
    const zoom = small ? 2.1 : clamp(1 / (x1 - x0 + 0.07), 1, 1.8);
    const pw = view.width * zoom;
    const ph = pw * (a.page.h / a.page.w);
    const x = clamp(small ? 14 - x0 * pw : view.width / 2 - ((x0 + x1) / 2) * pw, view.width - pw, 0);
    const y = clamp(view.height * 0.46 - ((y0 + y1) / 2) * ph, view.height - ph, 0);
    inner.style.setProperty("--pw", `${pw.toFixed(1)}px`);
    inner.style.setProperty("--x", `${x.toFixed(1)}px`);
    inner.style.setProperty("--y", `${y.toFixed(1)}px`);
    inner.querySelectorAll(".hl").forEach((n) => n.remove());
    for (const [bx, by, bw, bh] of boxes) {
      const mark = document.createElement("span");
      mark.className = "hl";
      mark.style.left = `${bx * 100}%`;
      mark.style.top = `${by * 100}%`;
      mark.style.width = `${bw * 100}%`;
      mark.style.height = `${bh * 100}%`;
      inner.append(mark);
    }
  }
  function drawAsk() {
    const a = asks[ask];
    const put = (id: string, v: string) => {
      const n = $(id);
      if (n) n.textContent = v;
    };
    put("#pg-n", a.source);
    put("#pg-ask", a.ask);
    put("#pg-quote", a.quote);
    if (pg) pg.href = a.href;
    if (img && img.getAttribute("src") !== a.page.img) {
      img.width = a.page.w;
      img.height = a.page.h;
      img.alt = `${a.title}, the cited page`;
      img.src = a.page.img;
    }
    // the words above changed height, so the page's frame did too
    requestAnimationFrame(place);
  }
  const turnAsk = (by: number) => {
    ask = (ask + by + asks.length) % asks.length;
    drawAsk();
  };
  $("#pg-prev")?.addEventListener("click", () => turnAsk(-1));
  $("#pg-next")?.addEventListener("click", () => turnAsk(1));

  /* ---- drawing, and drawing again when the window changes size ------------------------ */
  function draw() {
    drawViews();
    drawDip();
    drawSignal();
    place();
  }
  let timer = 0;
  let seen = "";
  new ResizeObserver(() => {
    const r = win.getBoundingClientRect();
    const key = `${Math.round(r.width)}x${Math.round(r.height)}`;
    if (key === seen) return;
    const firstTime = !seen;
    seen = key;
    clearTimeout(timer);
    if (firstTime) draw();
    else timer = window.setTimeout(draw, 120);
  }).observe(win);

  let vh = innerHeight;
  addEventListener("resize", () => {
    if (innerHeight === vh) return;
    vh = innerHeight;
    watchParas();
  });
  wide.addEventListener("change", watchParas);

  show("me");
  watchParas();

  // the other pages, fetched once the first screen has settled
  addEventListener("load", () => {
    const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 600));
    idle(() => asks.slice(1).forEach((a) => (new Image().src = a.page.img)));
  });

  /* ---- the window leans a little toward the pointer ------------------------------------ */
  let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
  const drifting = () => wide.matches && fine.matches && !calm.matches;
  function settle() {
    cx += (tx - cx) * 0.085;
    cy += (ty - cy) * 0.085;
    const done = Math.abs(tx - cx) < 0.002 && Math.abs(ty - cy) < 0.002;
    if (done) { cx = tx; cy = ty; }
    win.style.setProperty("--dx", `${(cx * 6).toFixed(2)}px`);
    win.style.setProperty("--dy", `${(cy * 6).toFixed(2)}px`);
    win.style.setProperty("--ry", `${(cx * 1.1).toFixed(3)}deg`);
    win.style.setProperty("--rx", `${(-cy * 1.1).toFixed(3)}deg`);
    raf = done ? 0 : requestAnimationFrame(settle);
  }
  const lean = (x: number, y: number) => {
    tx = x;
    ty = y;
    if (!raf) raf = requestAnimationFrame(settle);
  };
  addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse" || !drifting()) return;
      const r = win.getBoundingClientRect();
      lean(
        clamp((e.clientX - (r.left + r.width / 2)) / (innerWidth * 0.6), -1, 1),
        clamp((e.clientY - (r.top + r.height / 2)) / (innerHeight * 0.6), -1, 1),
      );
    },
    { passive: true },
  );
  document.documentElement.addEventListener("pointerleave", () => lean(0, 0));
  const rest = () => { if (!drifting()) lean(0, 0); };
  calm.addEventListener("change", rest);
  wide.addEventListener("change", rest);
}
