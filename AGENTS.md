# noahairmet.com

Noah Airmet's personal site. Astro static pages served as Workers static assets by the
Worker `noahairmet-com` (`noahairmet.com` and `www`). `docs/BEE-APP.md` covers Katie's
workout app at `/bee`; read it before touching `public/bee/`.

- Home: `src/pages/index.astro`, `src/styles/home.css`, `src/scripts/home.ts`, words in
  `src/data/content.ts`. One fixed view of the La Sals (USGS 3DEP), one scene of words to an
  hour of the day; `src/scripts/lasal/hours.js` holds the hours and how the range sits in the
  window, `day.js` draws it. A new job needs a new hour, and `test/smoke.test.mjs` counts them.
- The still pictures in `public/img/range/` hold the view until the live drawing is up, and
  stay where there is no WebGL. After a change to `hours.js` or the look of `day.js`, redraw
  them against a running dev server: `node scripts/stills.mjs`.
- `node scripts/range.mjs` packs the elevation data the page loads (`public/lasal/*.bin`).
- Writing: `src/content/writing/` (`/writing/`, `/rss.xml`).
- Share card: `node scripts/card.mjs` against a running dev server, then bump `?v=` in
  `src/site.ts`.
- The font is self-hosted Geist. Instrument Serif is banned.

## Copy and privacy

- Noah owns every published word; check passages over two sentences against Pangram 4
  (max 5 passes) and `~/development/writing/style-guide.md`.
- Internal/unlisted tools (`corpus.`, `pulpit-archive`, `Gospel Scholar`, `clipfarm`,
  `gleaner`, `kingfollett`, `hymns.noahairmet`), `CitationBench`, and how-the-site-was-built
  explanations stay off the site; `test/smoke.test.mjs` enforces it.
- `/bee/*` has no analytics (its own stricter CSP in `public/_headers`).

## Check and deploy

```bash
npm run dev                   # http://localhost:4321
npm run verify                # astro check, build, smoke tests
npx wrangler versions upload  # preview URL without touching production
npm run deploy                # verify, then production
```

Pushing to GitHub does not deploy. Noah browses in Safari, so a look change gets checked in the
real Safari on the iMac as well as in Playwright.
