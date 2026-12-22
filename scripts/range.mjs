// Packs the La Sal elevation data the home page draws into three small files:
//   node scripts/range.mjs
// Reads the full USGS grids in public/lasal/, writes near.bin, wide.bin and
// lines.json beside them. The page samples the land at 1024 across, so that is
// what ships. The heights travel as plain numbers, never through a canvas:
// Safari's fingerprinting protection adds noise to pixels read back from one.
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import sharp from "sharp";

const dir = new URL("../public/lasal/", import.meta.url).pathname;
const json = (f) => JSON.parse(readFileSync(dir + f, "utf8"));

async function pack(from, to, meta, w, step) {
  const { data, info } = await sharp(dir + from).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, c = info.channels, span = meta.max_m - meta.min_m;
  const m = (x, y) => meta.min_m + ((data[(y * W + x) * c] * 256 + data[(y * W + x) * c + 1]) / 65535) * span;
  const h = Math.round((w * H) / W), q = new Int32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = (i / (w - 1)) * (W - 1), y = (j / (h - 1)) * (H - 1);
    const a = Math.min(Math.floor(x), W - 2), b = Math.min(Math.floor(y), H - 2), fx = x - a, fy = y - b;
    const v = (m(a, b) * (1 - fx) + m(a + 1, b) * fx) * (1 - fy) + (m(a, b + 1) * (1 - fx) + m(a + 1, b + 1) * fx) * fy;
    q[j * w + i] = Math.round((v - meta.min_m) / step);
  }
  // each height as its difference from the slope around it, high and low bytes apart
  const out = Buffer.alloc(w * h * 2), at = (i, j) => (i < 0 || j < 0 ? 0 : q[j * w + i]);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const d = at(i, j) - at(i - 1, j) - at(i, j - 1) + at(i - 1, j - 1), z = d >= 0 ? d * 2 : -d * 2 - 1, k = j * w + i;
    out[k] = z & 255; out[w * h + k] = z >> 8;
  }
  const gz = gzipSync(out, { level: 9 });
  writeFileSync(dir + to, gz);
  console.log(to, w, h, `${(gz.length / 1e6).toFixed(2)} MB`);
  return { file: to, w, h, min: meta.min_m, step };
}

const dem = json("dem.json"), wide = json("wide.json");
const near = await pack("dem-hi.webp", "near.bin", json("dem-hi.json"), 1024, 0.5);
const far = await pack("wide-2048.webp", "wide.bin", wide, 1024, 1);
const line = (pts) => pts.map(([u, v]) => [+u.toFixed(4), +v.toFixed(4)]);
const box = ({ west, south, east, north }) => ({ west, south, east, north });
writeFileSync(dir + "lines.json", JSON.stringify({ trail: line(json("trail.json").points), river: line(json("water.json").river) }));
console.log(JSON.stringify({ near: { ...near, ...box(dem), kmW: dem.width_km, kmH: dem.height_km, base: dem.min_m }, wide: { ...far, ...box(wide) } }));
