# noahairmet.com

Noah Airmet's personal site: full-bleed La Sal Institute woodblock views (rendered live in WebGL2 over depth-layer atlases) and Noah's own Utah/Wyoming mountain photos, an expandable work ledger with interactive figures (audience signal pipeline and Catchword page-cited search), writing, and contact. Astro static, strict CSP, served as Cloudflare Workers static assets.

`docs/BEE-APP.md` covers Katie's workout app at `/bee`; read it before touching `public/bee/`.

```bash
npm install
npm run dev       # http://localhost:4321
npm run verify    # astro check, build, smoke tests
npm run preview   # built site under Wrangler with Worker + headers
npm run deploy    # verify, then production
```
