// Draws the home page's still pictures into public/img/range/: every hour in
// every framing, from the same drawing the page runs live, in flat tints.
//   npm run dev, then node scripts/stills.mjs [http://127.0.0.1:4321]
// No star is drawn as high as the lettering, which a still cannot step around.
// Needed again whenever hours.js or the look in day.js changes.
// Uses the Playwright in ~/development/tools/ui-check and the sharp that Astro brings.
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { FRAMINGS, HOURS } from "../src/scripts/lasal/hours.js";
const { chromium } = await import(`${homedir()}/development/tools/ui-check/node_modules/playwright/index.mjs`);

const base = process.argv[2] ?? "http://127.0.0.1:4321";
const out = fileURLToPath(new URL("../public/img/range/", import.meta.url));
// Wide enough for any window that uses the framing, so the page only ever crops the sides.
const SIZES = { tall: [800, 1000], short: [1680, 700], wide: [2400, 1000] };
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu"] });
for (const { name } of FRAMINGS) {
  const [width, height] = SIZES[name];
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
  await page.goto(`${base}/404/`);
  await page.evaluate(async () => {
    const { mountRange } = await import("/src/scripts/lasal/day.js");
    const { fetchRange } = await import("/src/scripts/lasal/hours.js");
    const frame = document.createElement("div");
    frame.style.cssText = "position:fixed;inset:0;z-index:999";
    document.body.replaceChildren(frame);
    window.at = 0;
    await mountRange({ frame, files: fetchRange(), progress: () => window.at, words: () => [new DOMRect(0, 0, innerWidth, innerHeight * 0.48)], onLive() {}, reducedMotion: true, tone: true });
  });
  for (const [i, h] of HOURS.entries()) {
    await page.evaluate((i) => {
      window.at = i;
      dispatchEvent(new Event("scroll"));
      return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))));
    }, i);
    const { size } = await sharp(await page.screenshot()).webp({ quality: 72, effort: 6, smartSubsample: true }).toFile(`${out}${h.name}-${name}.webp`);
    console.log(`${h.name}-${name}`, `${Math.round(size / 1024)} KB`);
  }
  await page.close();
}
await browser.close();
