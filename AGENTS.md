# noahairmet.com

Noah Airmet's personal site. Astro static pages served as Workers static assets by the
Worker `noahairmet-com` (`noahairmet.com` and `www`). `docs/BEE-APP.md` covers Katie's
workout app at `/bee`; read it before touching `public/bee/`.

- Home: `src/pages/index.astro`, `src/styles/home.css`, `src/data/content.ts`; the 3D La
  Sal hero is `src/scripts/lasal/` + `public/lasal/` (real USGS 3DEP DEM).
- Writing: `src/content/writing/` (`/writing/`, `/rss.xml`).
- Share card: `node scripts/card.mjs` against a running dev server, then bump `?v=` in
  `src/site.ts`.
- Fonts are self-hosted Newsreader and Schibsted Grotesk. Instrument Serif is banned.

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

Pushing to GitHub does not deploy.
