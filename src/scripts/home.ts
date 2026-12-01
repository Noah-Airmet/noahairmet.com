// Home page: live 3D Bayer-dithered aerial range orbit over the La Sal Mountains
// and daily views chart in the pipeline row.

import { dailyViews, fmt } from "./figures";
import "./run";

const still = matchMedia("(prefers-reduced-motion: reduce)");

const frame = document.getElementById("hero-frame");
const pinsEl = document.getElementById("pins");
const titleEl = document.querySelector<HTMLElement>(".name");
const navEl = document.getElementById("hero-nav");

if (frame) {
  const boot = () =>
    import("./lasal/dither-orbit.js")
      .then(({ mountDitherOrbit }) =>
        mountDitherOrbit({
          frame,
          pinsEl,
          titleEl,
          navEl,
          reducedMotion: still.matches,
        }),
      )
      .catch(() => undefined);

  if (document.readyState === "complete") boot();
  else addEventListener("load", boot, { once: true });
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
