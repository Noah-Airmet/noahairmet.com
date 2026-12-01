// Home page: live 3D Bayer-dithered aerial drone loops over the La Sal range,
// loop/tag/orbit controls, and daily views chart in the pipeline row.

import { dailyViews, fmt } from "./figures";
import "./run";

const still = matchMedia("(prefers-reduced-motion: reduce)");

/* ---- hero: live 3D dithered aerial drone loops ----------------------------- */
const frame = document.getElementById("hero-frame");
const pinsEl = document.getElementById("pins");
const titleEl = document.querySelector<HTMLElement>(".name");
const navEl = document.getElementById("hero-nav");
const capTitle = document.getElementById("cap-title");
const capMeta = document.getElementById("cap-meta");
const loopPicker = document.getElementById("loop-picker");
const btnTags = document.getElementById("btn-tags");
const btnOrbit = document.getElementById("btn-orbit");

if (frame) {
  const boot = () =>
    import("./lasal/dither-orbit.js")
      .then(({ mountDitherOrbit }) =>
        mountDitherOrbit({
          frame,
          pinsEl,
          titleEl,
          navEl,
          capTitle,
          capMeta,
          reducedMotion: still.matches,
          onLoopChange: (key: string) => {
            loopPicker?.querySelectorAll<HTMLButtonElement>("button[data-loop]").forEach((b) => {
              b.setAttribute("aria-pressed", b.dataset.loop === key ? "true" : "false");
            });
          },
        }),
      )
      .then((ctrl) => {
        if (!ctrl) return;
        if (btnOrbit) btnOrbit.setAttribute("aria-pressed", ctrl.state.orbit ? "true" : "false");
        if (btnTags) btnTags.setAttribute("aria-pressed", ctrl.state.tags ? "true" : "false");

        loopPicker?.addEventListener("click", (e) => {
          const btn = (e.target as Element | null)?.closest<HTMLButtonElement>("button[data-loop]");
          if (!btn?.dataset.loop) return;
          ctrl.go(btn.dataset.loop);
        });

        btnTags?.addEventListener("click", () => {
          const next = !ctrl.state.tags;
          ctrl.setTags(next);
          btnTags.setAttribute("aria-pressed", next ? "true" : "false");
        });

        btnOrbit?.addEventListener("click", () => {
          const next = !ctrl.state.orbit;
          ctrl.setOrbit(next);
          btnOrbit.setAttribute("aria-pressed", next ? "true" : "false");
        });

        window.addEventListener("na:typechange", () => {
          ctrl.refreshVeil();
        });
      })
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
