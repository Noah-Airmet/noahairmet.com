// Home page: hero picture picker, live La Sal WebGL prints, and daily views
// chart in the pipeline row. The episode signal instrument lives in run.ts.
// Everything dynamic goes through the CSSOM so the page passes the CSP.

import { dailyViews, fmt } from "./figures";
import "./run";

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
    const chosen = picker?.querySelector<HTMLInputElement>("input:checked")?.value;
    if (chosen && chosen !== key) return;
    if (!still.matches && "startViewTransition" in document) document.startViewTransition(apply);
    else apply();
  });
}

if (hero && picker) {
  picker.hidden = false;
  picker.addEventListener("change", (e) => show((e.target as HTMLInputElement).value));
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

// the two La Sal prints, rendered live over their stills once the page is done
if (hero && !still.matches) {
  const live = () => void import("./print").catch(() => undefined);
  if (document.readyState === "complete") live();
  else addEventListener("load", live, { once: true });
}

/* ---- pipeline row: daily views --------------------------------------------- */
const daily = document.getElementById("daily");
if (daily) {
  const day = document.getElementById("d-day");
  const views = document.getElementById("d-views");
  const cum = document.getElementById("d-cum");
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
