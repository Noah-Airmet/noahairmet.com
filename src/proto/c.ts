// Prototype C: the hero's picture picker, the daily chart in the podcast row,
// and the cited page in the fellowship row. The podcast row's instrument (one
// episode's signal and its moments) is in c-run.ts. Everything dynamic is set through
// the CSSOM (no style attributes), so the page passes the site's CSP.

import { dailyViews, fmt } from "./figures";
import { research } from "./copy";
import "./c-run";

const still = matchMedia("(prefers-reduced-motion: reduce)");

/* ---- hero: four pictures, one at a time ------------------------------------ */
const hero = document.querySelector<HTMLElement>(".hero");
const picker = document.querySelector<HTMLFieldSetElement>(".picker");
const capTitle = document.getElementById("cap-title");
const capCredit = document.getElementById("cap-credit");

function load(pic: HTMLElement) {
  const img = pic.querySelector("img");
  if (!img) return Promise.resolve();
  if (!img.getAttribute("src") && img.dataset.src) img.src = img.dataset.src;
  return img.decode().catch(() => undefined);
}

function show(key: string) {
  if (!hero) return;
  const next = hero.querySelector<HTMLElement>(`.view[data-key="${key}"]`);
  if (!next || next.hasAttribute("data-on")) return;
  const apply = () => {
    hero.querySelectorAll<HTMLElement>(".view").forEach((v) => {
      const on = v === next;
      v.toggleAttribute("data-on", on);
      if (on) v.removeAttribute("aria-hidden");
      else v.setAttribute("aria-hidden", "true");
    });
    hero.dataset.view = key;
    hero.dataset.ink = next.dataset.ink;
    hero.dataset.name = next.dataset.name;
    if (capTitle) capTitle.textContent = next.dataset.title ?? "";
    if (capCredit) capCredit.textContent = next.dataset.credit ?? "";
  };
  load(next).then(() => {
    // only the latest choice wins if two were made while a picture loaded
    const chosen = picker?.querySelector<HTMLInputElement>("input:checked")?.value;
    if (chosen && chosen !== key) return;
    if (!still.matches && "startViewTransition" in document) document.startViewTransition(apply);
    else apply();
  });
}

if (hero && picker) {
  picker.hidden = false;
  picker.addEventListener("change", (e) => show((e.target as HTMLInputElement).value));
  // have the picture ready by the time the choice is made
  picker.querySelectorAll("label").forEach((l) => {
    const warm = () => {
      const key = l.querySelector("input")?.value;
      const pic = key && hero.querySelector<HTMLElement>(`.view[data-key="${key}"]`);
      if (pic) load(pic);
    };
    l.addEventListener("pointerenter", warm, { once: true });
    l.addEventListener("focusin", warm, { once: true });
  });
}

// the two La Sal prints, printed live over their stills: fetched once the page itself is done
if (hero && !still.matches) {
  const live = () => void import("./c-print").catch(() => undefined);
  if (document.readyState === "complete") live();
  else addEventListener("load", live, { once: true });
}

/* ---- the podcast row: views a day -------------------------------------------- */
const daily = document.getElementById("daily");
if (daily) {
  const day = document.getElementById("d-day");
  const views = document.getElementById("d-views");
  const cum = document.getElementById("d-cum");
  // drawn at about the size it's shown, so the dates under it stay readable
  const narrow = matchMedia("(max-width: 600px)");
  const draw = () =>
    dailyViews(daily, {
      w: narrow.matches ? 360 : 640,
      h: narrow.matches ? 190 : 240,
      gap: narrow.matches ? 2 : 4,
      onScrub: (_i, d) => {
        if (day) day.textContent = d.label;
        if (views) views.textContent = fmt.format(d.views);
        if (cum) cum.textContent = fmt.format(d.cum);
      },
    });
  draw();
  narrow.addEventListener("change", draw);
}

/* ---- the fellowship row: a cited answer and its page ------------------------- */
const page = document.getElementById("page") as HTMLAnchorElement | null;
const inner = document.getElementById("page-in");
const img = document.getElementById("page-img") as HTMLImageElement | null;
const lead = document.getElementById("cite-lead");
const words = document.getElementById("cite-words");
const source = document.getElementById("cite-source");
const asks = research.asks;
let current = 0;

/** Move the page so the quoted lines sit in the window, and lay the yellow over them. */
function place() {
  if (!page || !inner) return;
  const a = asks[current];
  const w = inner.clientWidth;
  const view = page.clientHeight;
  if (!w || !view) return; // the row is closed
  const h = w * (a.page.h / a.page.w);
  const boxes = a.page.hl;
  const top = Math.min(...boxes.map((b) => b[1])) * h;
  const bottom = Math.max(...boxes.map((b) => b[1] + b[3])) * h;
  const y = Math.max(0, Math.min(h - view, (top + bottom) / 2 - view * 0.45));
  inner.style.setProperty("--y", `${-y.toFixed(1)}px`);
  // on a phone the page is shown larger than its window, so centre the lines sideways too
  const wide = page.clientWidth;
  const left = Math.min(...boxes.map((b) => b[0])) * w;
  const right = Math.max(...boxes.map((b) => b[0] + b[2])) * w;
  const x = Math.max(0, Math.min(w - wide, (left + right) / 2 - wide / 2));
  inner.style.setProperty("--x", `${-x.toFixed(1)}px`);
  inner.querySelectorAll(".hl").forEach((n) => n.remove());
  for (const [bx, by, bw, bh] of boxes) {
    const mark = document.createElement("span");
    mark.className = "hl";
    mark.style.left = `${bx * 100}%`;
    mark.style.top = `${by * h}px`;
    mark.style.width = `${bw * 100}%`;
    mark.style.height = `${bh * h}px`;
    inner.append(mark);
  }
}

function ask(i: number) {
  if (!page || !inner || !img || i === current) return;
  current = i;
  const a = asks[i];
  document.querySelectorAll<HTMLButtonElement>(".ask").forEach((b) => b.setAttribute("aria-pressed", String(+(b.dataset.ask ?? -1) === i)));
  if (lead) lead.textContent = a.lead;
  if (words) words.textContent = a.quote;
  if (source) source.textContent = a.source;
  page.href = a.href;
  inner.querySelectorAll(".hl").forEach((n) => n.remove());
  inner.classList.add("swap");
  img.alt = `${a.title}, the cited page`;
  img.width = a.page.w;
  img.height = a.page.h;
  img.src = a.page.img;
  img.decode().catch(() => undefined).then(() => {
    place();
    inner.classList.remove("swap");
  });
}

if (page && inner && img) {
  document.querySelectorAll<HTMLButtonElement>(".ask").forEach((b) => b.addEventListener("click", () => ask(+(b.dataset.ask ?? 0))));
  // the window has no size until its row opens, and changes size with the page
  new ResizeObserver(place).observe(page);
  if (img.complete) place();
  else img.addEventListener("load", place, { once: true });
}
