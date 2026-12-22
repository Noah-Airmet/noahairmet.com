import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { FRAMINGS, HOURS } from "../src/scripts/lasal/hours.js";

const root = new URL("../", import.meta.url).pathname;
const dist = join(root, "dist");
const read = (file) => readFileSync(join(dist, file), "utf8");
const walk = (directory) =>
  readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
const pages = () => walk(dist).filter((f) => f.endsWith(".html") && !f.includes("/bee/"));

test("the build emits every route, data file and control file", () => {
  for (const file of [
    "index.html", "404.html", "writing/index.html", "writing/professional-commitments/index.html",
    "rss.xml", "sitemap-index.xml", "resume/noah-airmet-resume.pdf", "bee/index.html", "bee/sw.js",
    "favicon.svg", "favicon.ico", "apple-touch-icon.png", "og/card.png",
    "_headers", "_redirects", "robots.txt", "data/last-out.json",
    "card/index.html",
  ]) assert.ok(existsSync(join(dist, file)), `${file} should exist in dist`);
});

test("every page works under the CSP: no inline scripts, styles or style attributes", () => {
  for (const file of pages()) {
    const html = readFileSync(file, "utf8");
    assert.doesNotMatch(html, /<style/, `${file}: inline <style>`);
    assert.doesNotMatch(html, /\sstyle="/, `${file}: style attribute`);
    for (const [tag] of html.matchAll(/<script\b[^>]*>/g)) {
      assert.match(tag, /\ssrc="\//, `${file}: inline or third-party script ${tag}`);
    }
    assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic|cdn\.|unpkg|jsdelivr/, `${file}: external asset`);
  }
});

test("pages carry the accessibility and metadata basics", () => {
  for (const file of pages()) {
    const html = readFileSync(file, "utf8");
    assert.match(html, /<a class="skip" href="#main">Skip to content<\/a>/, file);
    assert.match(html, /id="main"/, file);
    assert.match(html, /<meta name="description"/, file);
    assert.match(html, /<link rel="canonical" href="https:\/\/noahairmet\.com\//, file);
    const m = html.match(/<meta property="og:image" content="https:\/\/noahairmet\.com(\/[^"?]+)/);
    assert.ok(m && existsSync(join(dist, m[1])), `${file}: og:image exists`);
  }
});

test("the home page says who Noah is in real text, and how to reach him", () => {
  const home = read("index.html");
  assert.match(home, /<h1 class="name"><span>Noah<\/span> <span>Airmet<\/span><\/h1>/);
  assert.match(home, /AI &amp; Security Systems Engineer/);
  assert.match(home, /href="https:\/\/ancientamericafoundation\.org"/);
  assert.match(home, /Lead Technical Fellow/);
  assert.match(home, /La Sal Institute/);
  assert.match(home, /href="https:\/\/x\.com\/transfigurism"/);
  assert.match(home, /href="https:\/\/x\.com\/AirmetNoah"/);
  assert.match(home, /href="\/resume\/noah-airmet-resume\.pdf"/);
  assert.match(home, /href="mailto:noah\.airmet@icloud\.com"/);
  assert.doesNotMatch(home, /<meta name="robots"/);
  assert.doesNotMatch(home, /<a [^>]*href="https:\/\/noahairmet\.com/, "links stay within the site");
});

test("each scene on the home page has its hour, and each hour its stills", () => {
  const home = read("index.html");
  assert.equal([...home.matchAll(/<section class="scene"/g)].length, HOURS.length);
  for (const id of ["work", "writing", "contact"]) assert.match(home, new RegExp(`<section class="scene" id="${id}"`));
  for (const h of HOURS) for (const f of FRAMINGS) {
    const still = `img/range/${h.name}-${f.name}.webp`;
    assert.ok(existsSync(join(dist, still)), still);
  }
  for (const file of ["near.bin", "wide.bin", "lines.json"]) assert.ok(existsSync(join(dist, "lasal", file)), file);
});

test("the full elevation data and earlier photos keep their addresses", () => {
  for (const file of [
    "lasal/dem.json",
    "lasal/dem-hi.json",
    "lasal/dem-hi.webp",
    "lasal/wide.json",
    "lasal/wide-2048.webp",
    "lasal/wgl-light.webp",
    "lasal/wgl-more.webp",
    "lasal/wgl-wide.webp",
    "lasal/trail.json",
    "lasal/water.json",
  ]) {
    assert.ok(existsSync(join(dist, file)), file);
  }
  for (const img of [
    "noah-headshot.webp",
    "tetons-alpenglow.webp",
    "tetons-pond.webp",
    "timp-goats-lupine.webp",
    "timp-goats-scree.webp",
    "waterski-quail-creek.webp",
    "ski-park-city.webp",
    "slot-canyon.webp",
    "snowmobile.webp",
  ]) {
    assert.ok(existsSync(join(dist, `img/${img}`)), `img/${img}`);
  }
});

// Internal/unlisted tools, CitationBench, and AI-slop metadata stay off the site.
test("only what Noah wants advertised is on the site", () => {
  const files = walk(dist).filter((f) => /\.(html|css|js|xml|txt)$/.test(f) && !f.includes("/bee/"));
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    assert.doesNotMatch(text, /corpus\./i, `${file} must not reference corpus`);
    assert.doesNotMatch(text, /kingfollett\.|hymns\.noahairmet/i, `${file} must not link unlisted projects`);
    assert.doesNotMatch(text, /pulpit-archive|Gospel Scholar|clipfarm|gleaner/i, `${file} must not advertise internal tools`);
    assert.doesNotMatch(text, /frontier model|Claude Fable|Claude Opus/i, `${file} must not explain how the site was made`);
    assert.doesNotMatch(text, /CitationBench/i, `${file} must not advertise CitationBench`);
    assert.doesNotMatch(text, /harness engineer|digital editions|AI governance and GRC/i, `${file} must not use forbidden copy`);
  }
});

test("redirects keep old URLs alive and cannot loop the résumé", () => {
  const redirects = read("_redirects");
  assert.doesNotMatch(redirects, /^\/resume\/\*/m);
  assert.match(redirects, /^\/resume \/resume\/noah-airmet-resume\.pdf 301$/m);
  assert.match(redirects, /^\/field-notes\/\* \/writing\/:splat 301$/m);
  assert.match(redirects, /^\/commitments\.html \/writing\/professional-commitments\/ 301$/m);
  assert.match(redirects, /^\/pulpit \/ 301$/m);
  assert.match(redirects, /^\/safetypage https:\/\/safetypage\.noahairmet\.com\/ 302$/m);
  assert.match(redirects, /^\/catchword https:\/\/safetypage\.noahairmet\.com\/ 302$/m);
});

test("security headers allow exactly what the page calls", () => {
  const headers = read("_headers");
  assert.match(headers, /Content-Security-Policy: default-src 'self'/);
  assert.match(headers, /connect-src 'self' https:\/\/cloudflareinsights\.com https:\/\/safetypage-api\.noahairmet\.com;/);
  assert.match(headers, /X-Content-Type-Options: nosniff/);
  assert.match(headers, /\/bee\/\*\n\s+Content-Security-Policy: script-src 'self'; connect-src 'self'/);
});

test("styles are external, fonts self-hosted, reduced motion honored", () => {
  const assets = walk(join(dist, "_astro"));
  const css = assets.filter((f) => f.endsWith(".css")).map((f) => readFileSync(f, "utf8")).join("\n");
  assert.match(css, /prefers-reduced-motion/);
  assert.ok(assets.filter((f) => f.endsWith(".woff2")).length >= 2, "Geist regular and italic are self-hosted");
  assert.doesNotMatch(css, /Instrument Serif|Geist Mono/i, "Instrument Serif and Geist Mono are retired");
});

test("rss carries the writing", () => {
  const feed = read("rss.xml");
  assert.match(feed, /Professional commitments/);
  assert.match(feed, /\/writing\/professional-commitments\//);
});

test("built pages do not contain broken internal links", () => {
  for (const file of pages()) {
    const html = readFileSync(file, "utf8");
    for (const [, href] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (!href.startsWith("/") || href.startsWith("//")) continue;
      const pathname = href.split(/[?#]/)[0];
      const target = pathname.endsWith("/") ? join(dist, pathname, "index.html") : join(dist, pathname);
      assert.ok(existsSync(target), `${file} links to missing ${pathname}`);
    }
  }
});

test("the résumé on the web leaves out the phone number", () => {
  const text = execFileSync("pdftotext", [join(dist, "resume/noah-airmet-resume.pdf"), "-"], { encoding: "utf8" });
  assert.match(text, /noah\.airmet@icloud\.com/);
  assert.doesNotMatch(text, /\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}/);
});
