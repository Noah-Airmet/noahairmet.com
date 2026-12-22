// The home page: fixed words over one fixed view of the La Sals, and a day that
// passes as the page scrolls. A still picture of the hour holds the view until
// the live drawing is up, and stays for good where there is no WebGL.

import { HOURS, FRAMINGS, fetchRange } from "./lasal/hours.js";

const root = document.documentElement;
const range = document.getElementById("range")!;
const scenes = [...document.querySelectorAll<HTMLElement>(".scene")];
const words = scenes.map((s) => s.querySelector<HTMLElement>(".words")!);
const last = scenes.length - 1;
const dark = HOURS.findIndex((h) => h.dark);

/** Where the page stands in the day: 0 at the first scene, 1 at the second, and so on. */
function hour() {
  const y = Math.max(scrollY, 0);
  for (let i = last; i > 0; i--) if (y >= scenes[i].offsetTop - 1) return i === last ? last : i + Math.max(0, y - scenes[i].offsetTop) / scenes[i].offsetHeight;
  return Math.min(y / scenes[0].offsetHeight, 1);
}

/* ---- the stills ----------------------------------------------------------- */
let live = false;
let shown = 0;
let stills = Promise.resolve();

function still(h: number) {
  if (live || h === shown) return;
  shown = h;
  const next = range.querySelector("picture")!.cloneNode(true) as HTMLPictureElement;
  const img = next.querySelector("img")!;
  const src = (f: { name: string }) => `/img/range/${HOURS[h].name}-${f.name}.webp`;
  next.querySelectorAll("source").forEach((s, i) => (s.srcset = src(FRAMINGS[i])));
  img.src = src(FRAMINGS[2]);
  next.className = "next";
  stills = stills.then(async () => {
    if (live || h !== shown) return;
    await img.decode().catch(() => undefined);
    if (live || h !== shown) return;
    const old = [...range.querySelectorAll("picture")];
    old.at(-1)!.after(next);
    await Promise.all(next.getAnimations().map((a) => a.finished)).catch(() => undefined);
    old.forEach((p) => p.remove());
  });
}

/* ---- the words ------------------------------------------------------------ */
function show() {
  const p = hour();
  const near = Math.round(p);
  words.forEach((w, i) => {
    const o = Math.min(1, Math.max(0, (0.46 - Math.abs(p - i)) / 0.16));
    w.style.setProperty("--o", o.toFixed(3));
    w.classList.toggle("on", o > 0.5);
  });
  root.classList.toggle("first", p < 0.46);
  root.classList.toggle("dark", p > dark - 0.5);
  root.style.setProperty("--sky", HOURS[near].top);
  still(near);
}

/** The lettering on screen after dark, so no star sits behind it. */
function lettering() {
  const p = hour();
  if (p < dark - 0.6) return [];
  return [...document.querySelectorAll(".top nav, .top .me"), ...words[Math.round(p)].querySelectorAll(":scope > div, .essays > li")].map((e) => e.getBoundingClientRect());
}

// A window that changes size keeps its scene: the page is measured in window heights.
let at = 0;
let tall = scenes[0].offsetHeight;
addEventListener("scroll", () => {
  if (scenes[0].offsetHeight === tall) at = hour();
  show();
}, { passive: true });
addEventListener("resize", () => {
  if (scenes[0].offsetHeight !== tall) {
    tall = scenes[0].offsetHeight;
    const i = Math.floor(at);
    scrollTo({ top: scenes[i].offsetTop + (at - i) * scenes[i].offsetHeight, behavior: "instant" });
  }
  show();
});
at = hour();
show();

// Tabbing to a link in another scene brings that scene up.
scenes.forEach((s, i) =>
  s.addEventListener("focusin", () => {
    if (!words[i].classList.contains("on")) s.scrollIntoView();
  }),
);

/* ---- the live drawing ----------------------------------------------------- */
const files = fetchRange();
import("./lasal/day.js")
  .then(({ mountRange }) =>
    mountRange({
      frame: range,
      files,
      progress: hour,
      words: lettering,
      reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
      onLive(on: boolean) {
        live = on;
        if (!on) show();
      },
    }),
  )
  .catch(() => undefined);
files.catch(() => undefined);
