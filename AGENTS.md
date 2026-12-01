# noahairmet.com

Noah Airmet's personal site. Astro static pages served as Cloudflare Workers
static assets by the Worker `noahairmet-com` (`noahairmet.com` and `www`).
`docs/BEE-APP.md` covers Katie's workout app at `/bee`; read it before touching
`public/bee/`.

## Structure

- **Home (`src/pages/index.astro`, `src/styles/home.css`, `src/data/content.ts`):**
  - Full-bleed hero with 4 selectable views: two live 3D La Sal Institute
    woodblock views (Three.js CDLOD terrain from real 15 m USGS 3DEP DEM in
    `src/scripts/lasal/world.js` and `public/lasal/`, click-and-drag 3D look-around)
    plus Noah's Tetons alpenglow and Mount Timpanogos mountain goats photos.
    Leaving the hero clips it into a rounded window via CSS scroll-driven animation.
  - Statement + Noah's headshot portrait.
  - Expandable work ledger (`<details name="work">`): Simplicity Group,
    `@transfigurism`, Media analytics pipeline (with interactive episode signal
    instrument in `src/scripts/run.ts` + daily views bar chart in
    `src/scripts/figures.ts`), La Sal Institute (with 3-print strip), and BYU.
  - Writing index (`src/content/writing/`).
  - Outside photo gallery (Noah's selected Utah/Wyoming photos in `public/img/`).
  - Contact (`mailto:noah.airmet@icloud.com`, Résumé, GitHub, LinkedIn, X) and
    live Sand Flats night-print footer.
- **Writing (`/writing/`, `/writing/[slug]/`, `/rss.xml`):** Unified La Sal
  slate palette (`src/styles/theme.css`, `src/styles/prose.css`) with a scroll
  reading-progress line along the top bar and cross-document View Transitions.
- **Share card (`/card/`, `public/og/card.png`):** 1200×630 OG card featuring
  the La Sal Arches alpenglow print. Regenerate with `node scripts/card.mjs`
  against a running dev server and bump `?v=` in `src/site.ts`.
- **Fonts (`src/fonts/`):** Self-hosted Newsreader (roman + italic) and
  Schibsted Grotesk. Instrument Serif is banned.

## Copy & privacy rules

- Noah owns every published word; check passages over two sentences against
  Pangram 4 (max 5 passes) and `~/development/writing/style-guide.md`.
- Keep internal/unlisted tools (`corpus.`, `pulpit-archive`, `Gospel Scholar`,
  `clipfarm`, `gleaner`, `kingfollett`, `hymns.noahairmet`), `CitationBench`,
  and meta-explanations of how the site was built off the site.
  `test/smoke.test.mjs` enforces this on every build.
- Keep `/bee/*` free of analytics (`public/_headers` gives `/bee/*` its own
  stricter CSP).

## Check and deploy

```bash
npm run dev                   # http://localhost:4321
npm run verify                # astro check, build, smoke tests
npm run preview               # built site under Wrangler with Worker + headers
npx wrangler versions upload  # upload a preview URL without touching production
npm run deploy                # verify, then deploy to production
```

Pushing to GitHub does not deploy.
