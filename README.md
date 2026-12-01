# noahairmet.com

Noah Airmet's personal site: full-bleed live 3D La Sal Institute woodblock terrain (Three.js CDLOD from real USGS 3DEP elevation data, click-and-drag look-around) and Noah's own Utah/Wyoming mountain photos, an expandable work ledger with an interactive audience-signal pipeline figure, writing, and contact. Astro static, strict CSP, served as Cloudflare Workers static assets.

`docs/BEE-APP.md` covers Katie's workout app at `/bee`; read it before touching `public/bee/`.

```bash
npm install
npm run dev       # http://localhost:4321
npm run verify    # astro check, build, smoke tests
npm run preview   # built site under Wrangler with Worker + headers
npm run deploy    # verify, then production
```
