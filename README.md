# noahairmet.com

Noah Airmet's personal site. The home page is one live view of the La Sal Mountains, drawn with Three.js from USGS 3DEP elevation data and printed in dots, and the day passes from dawn to night as the page scrolls through his work. Writing sits on its own pages. Astro static, strict CSP, served as Cloudflare Workers static assets.

`docs/BEE-APP.md` covers Katie's workout app at `/bee`; read it before touching `public/bee/`.

```bash
npm install
npm run dev       # http://localhost:4321
npm run verify    # astro check, build, smoke tests
npm run preview   # built site under Wrangler with Worker + headers
npm run deploy    # verify, then production
```
