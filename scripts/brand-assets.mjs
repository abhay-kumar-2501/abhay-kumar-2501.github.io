#!/usr/bin/env node
// Brand assets: public/favicon.svg, public/apple-touch-icon.png, public/og.png and public/og-sentiment.png. Run by hand after a design
// change (`node scripts/brand-assets.mjs`); the outputs are committed, the build does not run this.
//
// - favicon.svg: "AK" in Baskervville 600 (OFL), drawn as glyph outlines (no font in an SVG favicon), paper-coloured on an ink square.
// - apple-touch-icon.png (180×180): the same mark, full-bleed (iOS rounds the corners), rasterised with sharp.
// - og.png (1200 by 630, every page but one): the name, one line and the Home hero's knot, finished, drawn from the same data
//   and code (src/lib/knot.ts, src/lib/montecarlo.ts) with a fixed seed, so a rerun gives the same picture.
// - og-sentiment.png (1200 by 630, the sentiment study): its question, the two authors and the holdout curves
//   (src/data/sentiment.json) stopped at their last crossing, where neither is ahead. No figures, no result.
// - The text of both is set in Baskervville (name, question) and Schibsted Grotesk (small text). Only a browser can
//   render them here (sharp's librsvg ignores @font-face), so the script downloads the two latin woff2 files from
//   Google Fonts (a plain font request, nothing about the site is sent) and serves a one-off page on 127.0.0.1:4599
//   that draws each SVG onto a canvas and posts the PNG back; open that URL in any browser. `--no-og` skips them.
// Colours and shapes follow the site, but strokes and text are larger: previews are often shown about 400px wide.
import { createServer } from "node:http";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { rgb } from "@visx/vendor/d3-color";
import { interpolateLab } from "@visx/vendor/d3-interpolate";
import { area, curveBasis, line } from "@visx/vendor/d3-shape";
import sharp from "sharp";

import {
  KNOT_YEARS,
  bands,
  futureKey,
  futurePaths,
  highlight,
  knotDist,
  knotLineCount,
  knotRandom,
  knotStrings,
  pastKey,
  pastStretches,
  pickStratified,
} from "../src/lib/knot.ts";
import { DEFAULT_SEED, RUNS, RUN_YEARS, createRunSource } from "../src/lib/montecarlo.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = join(ROOT, "public");

// Palette (src/app/globals.css, light theme).
const INK = "#191e28";
const GROUND = "#f8f4ec";
const MUTED = "#4f545d";
const BLUE = "#2f5da0";
const OCHRE = "#855412";

// ---------- favicon ----------
// 64-unit square; "AK" in Baskervville at weight 600 (the site's display face and wordmark, SIL OFL), cap height 25, centred. The outlines
// are the glyph paths of the static 600 TTF (fonts.googleapis.com), converted with opentype.js, converted once to path data, so no
// font is needed to draw the icon. Paper letters on an ink square.
const AK =
  "M9.22 44.50L5.13 44.61L5.13 43.44L5.45 43.41Q6.54 43.30 7.19 42.99Q7.85 42.67 8.36 41.89Q8.87 41.12 9.46 39.64L17.77 19.39L20.27 19.39L28.51 40.52Q29.11 42.04 29.78 42.65Q30.45 43.27 31.65 43.37L32.35 43.44L32.35 44.61L27.28 44.50L21.65 44.61L21.65 43.44L22.39 43.37Q23.83 43.23 24.22 42.44Q24.61 41.65 24.01 40.13L17.07 22.18L18.34 22.18L11.19 39.50Q10.70 40.77 10.68 41.60Q10.66 42.42 11.24 42.85Q11.82 43.27 12.95 43.37L13.83 43.44L13.83 44.61L9.22 44.50M23.20 35.91L12.35 35.91L12.81 34.39L22.77 34.39L23.20 35.91M51.08 23.41L39.78 36.08L39.78 33.76L48.48 24.01Q49.08 23.34 49.32 22.88Q49.57 22.42 49.57 21.96Q49.57 20.84 47.88 20.66L46.82 20.56L46.82 19.39L51.68 19.50L55.94 19.39L55.94 20.52L55.03 20.66Q54.11 20.80 53.18 21.44Q52.25 22.07 51.08 23.41M38.44 44.50L32.95 44.61L32.95 43.44L33.65 43.37Q34.85 43.23 35.42 42.95Q35.98 42.67 36.15 41.95Q36.33 41.23 36.33 39.82L36.33 24.18Q36.33 22.74 36.15 22.02Q35.98 21.30 35.40 21Q34.82 20.70 33.65 20.59L32.95 20.52L32.95 19.39L38.44 19.50L43.65 19.39L43.65 20.56L42.95 20.63Q41.93 20.70 41.38 21.01Q40.84 21.33 40.66 22.05Q40.49 22.77 40.49 24.18L40.49 39.82Q40.49 41.23 40.66 41.95Q40.84 42.67 41.40 42.95Q41.96 43.23 43.06 43.37L43.73 43.44L43.73 44.61L38.44 44.50M53.87 44.50L47.77 44.61L47.77 43.44L48.30 43.41Q49.92 43.30 49.92 42.32Q49.92 41.96 49.73 41.54Q49.54 41.12 49.04 40.45L42.70 31.37L45.87 28.34L52.81 38.48Q54.11 40.35 54.99 41.40Q55.87 42.46 56.63 42.88Q57.39 43.30 58.27 43.41L58.87 43.44L58.87 44.61";

function markSvg({ radius }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${radius}" fill="${INK}"/><path fill="${GROUND}" d="${AK}"/></svg>\n`;
}

writeFileSync(join(PUBLIC, "favicon.svg"), markSvg({ radius: 4 }));
await sharp(Buffer.from(markSvg({ radius: 0 })), { density: 300 })
  .resize(180, 180)
  .png()
  .toFile(join(PUBLIC, "apple-touch-icon.png"));
console.log("wrote public/favicon.svg, public/apple-touch-icon.png");

if (process.argv.includes("--no-og")) process.exit(0);

// ---------- share pictures ----------
// Latin subset of each face, found by its unicode-range (starts at U+0000-00FF) in the Google Fonts CSS.
async function latinFont(query, family) {
  const css = await (
    await fetch(`https://fonts.googleapis.com/css2?family=${query}&display=swap`, {
      headers: { "user-agent": "Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/120 Safari/537.36" },
    })
  ).text();
  const block = css.split("@font-face").find((b) => b.includes(`'${family}'`) && /unicode-range:\s*U\+0000-00FF/.test(b));
  const url = block && /url\((https:[^)]+\.woff2)\)/.exec(block)?.[1];
  if (!url) throw new Error(`${family} latin woff2 not found`);
  return Buffer.from(await (await fetch(url)).arrayBuffer()).toString("base64");
}
const serifB64 = await latinFont("Baskervville:wght@500", "Baskervville");
const sansB64 = await latinFont("Schibsted+Grotesk:wght@400..600", "Schibsted Grotesk");
const faceCss = `@font-face{font-family:"Baskervville";font-weight:500;src:url(data:font/woff2;base64,${serifB64}) format("woff2")}@font-face{font-family:"Schibsted Grotesk";font-weight:400 600;src:url(data:font/woff2;base64,${sansB64}) format("woff2")}`;

const serif = (size, weight) => `font-family="Baskervville" font-size="${size}" font-weight="${weight}"`;
const sans = (size, weight) => `font-family="Schibsted Grotesk" font-size="${size}" font-weight="${weight}"`;

/** The knot's line picks: change it to draw another set. */
const KNOT_SEED = 2028;
/** The knot is laid out as on a window W / SCALE wide, so its lines still show in a small preview. */
const SCALE = 1.6;

const readData = (file) => JSON.parse(readFileSync(join(ROOT, "src/data", file), "utf8"));
const [W, H] = [1200, 630];
const svgDoc = (defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs><style>${faceCss}</style>${defs}</defs>
<rect width="${W}" height="${H}" fill="${GROUND}"/>
${body}
</svg>
`;

/** og.png: the knot as Home finishes it (knot-view.ts: the same picks, joins, curves and colours), under the name. */
function homeSvg() {
  const { index } = readData("sp-real-return.json");
  const yearly = new Float32Array(RUNS * RUN_YEARS);
  const source = createRunSource(index, DEFAULT_SEED);
  for (let r = 0; r < RUNS; r++) source.nextYears(yearly, r * RUN_YEARS);
  const past = pastStretches(index);
  const future = futurePaths(yearly, RUNS);

  const n = knotLineCount(W / SCALE);
  const rand = knotRandom(KNOT_SEED);
  const drawnPast = pickStratified(past, pastKey, n, rand);
  const drawnFuture = pickStratified(future, futureKey, n, rand);
  const gold = highlight(past, drawnFuture, future, rand);

  // One log scale both sides, fitted to the drawn lines; Today on the centre axis.
  const values = [...drawnPast, ...drawnFuture, gold.past, gold.future].flatMap((p) => [...p]);
  const [up, down] = [Math.max(...values), -Math.min(...values)];
  const [top, bottom] = [44, 20];
  const k = (H - top - bottom) / (up + down);
  const today = top + k * up;
  const x = (side, year) => (W / 2 / KNOT_YEARS) * year + (side === "future" ? W / 2 : 0);
  const y = (v) => today - k * v;
  const years = (step) => Array.from({ length: KNOT_YEARS / step + 1 }, (_, i) => i * step);
  // Each half its own spline, so every string passes through Today.
  const half = (p, side, step) => line((t) => x(side, t), (t) => y(p[t])).digits(1).curve(curveBasis)(years(step));
  const string = (p, f, step) => half(p, "past", step) + half(f, "future", step).replace("M", "L");
  const band = (env, lo, hi, side) =>
    area((t) => x(side, t), (t) => y(env[lo][t]), (t) => y(env[hi][t])).digits(1).curve(curveBasis)(years(4));

  const wash = rgb(interpolateLab(INK, OCHRE)(0.2)).formatHex();
  const washes = [[bands(past), "past"], [bands(future), "future"]]
    .map(([env, side]) => `<path d="${band(env, 0, 3, side)}" fill-opacity="0.04"/><path d="${band(env, 1, 2, side)}" fill-opacity="0.05"/>`)
    .join("");
  const strings = knotStrings(drawnPast, drawnFuture)
    .map(([p, f], i) => `<path d="${string(p, f, 4)}" stroke-opacity="${(0.34 - 0.18 * knotDist(i, n)).toFixed(3)}"/>`)
    .join("");
  const goldPath = string(gold.past, gold.future, 2);
  // As on Home: the sides fade out, and the strings keep a sixth of their ink behind the text (the gold line passes clear of it).
  const defs = `<linearGradient id="sides"><stop offset="0" stop-color="#000"/><stop offset="0.05" stop-color="#fff"/><stop offset="0.95" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
<filter id="soft" x="-30%" y="-40%" width="160%" height="180%"><feGaussianBlur stdDeviation="26"/></filter>
<mask id="g" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="url(#sides)"/></mask>
<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="url(#sides)"/><rect x="40" y="40" width="640" height="245" fill="#000" fill-opacity="0.84" filter="url(#soft)"/></mask>`;
  return svgDoc(
    defs,
    `<g mask="url(#m)"><g fill="${wash}">${washes}</g>
<g fill="none" stroke="${wash}" stroke-width="${0.75 * SCALE}" stroke-linejoin="round">${strings}</g></g>
<g mask="url(#g)" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="${goldPath}" stroke="${GROUND}" stroke-opacity="0.85" stroke-width="10"/><path d="${goldPath}" stroke="${OCHRE}" stroke-width="4.5"/></g>
<circle cx="${W / 2}" cy="${today.toFixed(1)}" r="6" fill="${INK}"/>
<text x="72" y="142" ${serif(116, 500)} fill="${INK}">Abhay Kumar</text>
<text ${sans(40, 400)} fill="${MUTED}"><tspan x="76" y="222">Finance and economics,</tspan><tspan x="76" y="272">Penn State, class of 2028</tspan></text>`,
  );
}

/** og-sentiment.png: the study's question, and both holdout curves up to the last day they cross. */
function sentimentSvg() {
  const { rows } = readData("sentiment.json").holdout; // [year, buy_hold, strategy], growth of $1
  const ahead = (r) => Math.sign(r[1] - r[2]);
  const stop = rows.findLastIndex((r, i) => i > 0 && ahead(r) !== ahead(rows[i - 1]));
  const a = rows[stop - 1];
  const b = rows[stop];
  // Where the two lines meet between those two days: both curves end on this one point.
  const f = (a[2] - a[1]) / (a[2] - a[1] + b[1] - b[2]);
  const at = (c) => a[c] + f * (b[c] - a[c]);
  const shown = [...rows.slice(0, stop), [at(0), at(1), at(1)]];
  const plot = { x0: 80, x1: 730, y0: 560, y1: 362 };
  const ys = shown.flatMap((r) => [r[1], r[2]]);
  const [lo, hi] = [Math.min(...ys), Math.max(...ys)];
  const x = (v) => plot.x0 + ((v - rows[0][0]) / (at(0) - rows[0][0])) * (plot.x1 - plot.x0);
  const y = (v) => plot.y0 - ((v - lo) / (hi - lo)) * (plot.y0 - plot.y1);
  const curve = (c) => line((r) => x(r[0]), (r) => y(r[c])).digits(1)(shown);
  const key = (ty, colour, label) =>
    `<line x1="810" x2="858" y1="${ty - 12}" y2="${ty - 12}" stroke="${colour}" stroke-width="6"/><text x="878" y="${ty}" ${sans(36, 400)} fill="${INK}">${label}</text>`;
  return svgDoc(
    "",
    `<text ${serif(84, 500)} fill="${INK}"><tspan x="76" y="134">Can news sentiment</tspan><tspan x="76" y="228">beat buy and hold?</tspan></text>
<text x="80" y="298" ${sans(36, 400)} fill="${MUTED}">Abhay Kumar and Mohammed Almasbah</text>
<line x1="80" x2="1120" y1="${y(1).toFixed(1)}" y2="${y(1).toFixed(1)}" stroke="${MUTED}" stroke-width="2" stroke-dasharray="8 8"/>
<g fill="none" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"><path d="${curve(1)}" stroke="${INK}"/><path d="${curve(2)}" stroke="${BLUE}"/></g>
${key(430, INK, "Buy and hold")}${key(486, BLUE, "Our strategy")}`,
  );
}

const PICTURES = { "og.png": homeSvg(), "og-sentiment.png": sentimentSvg() };

const page = `<!doctype html><meta charset="utf-8"><title>Share pictures</title><body style="margin:0">
<p id="s">Rendering...</p>
<script type="module">
for (const [name, b64, weight] of [["Baskervville", "${serifB64}", "500"], ["Schibsted Grotesk", "${sansB64}", "400 600"]]) {
  const ff = new FontFace(name, "url(data:font/woff2;base64," + b64 + ")", { weight });
  await ff.load();
  document.fonts.add(ff);
}
for (const name of ${JSON.stringify(Object.keys(PICTURES))}) {
  const svg = await (await fetch("/svg/" + name)).text();
  const img = new Image();
  img.src = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  await img.decode();
  await new Promise((r) => setTimeout(r, 300));
  const c = Object.assign(document.createElement("canvas"), { width: ${W}, height: ${H} });
  c.style.cssText = "display:block;width:600px;margin-bottom:16px";
  document.body.append(c);
  c.getContext("2d").drawImage(img, 0, 0);
  const blob = await new Promise((r) => c.toBlob(r, "image/png"));
  await fetch("/" + name, { method: "POST", body: blob });
}
document.getElementById("s").textContent = "Saved the share pictures to public/. You can close this tab.";
</script>`;

const waiting = new Set(Object.keys(PICTURES));
const server = createServer((req, res) => {
  // The name comes from our own list, never from the request.
  const name = Object.keys(PICTURES).find((n) => req.url === `/${n}` || req.url === `/svg/${n}`);
  if (req.method === "GET" && req.url === "/") return res.writeHead(200, { "content-type": "text/html" }).end(page);
  if (req.method === "GET" && name && req.url === `/svg/${name}`)
    return res.writeHead(200, { "content-type": "image/svg+xml" }).end(PICTURES[name]);
  if (req.method === "POST" && name && req.url === `/${name}`) {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", async () => {
      const png = await sharp(Buffer.concat(chunks)).png({ compressionLevel: 9, palette: true, quality: 95 }).toBuffer();
      writeFileSync(join(PUBLIC, name), png);
      res.writeHead(204).end();
      console.log(`wrote public/${name} (${png.length} bytes)`);
      waiting.delete(name);
      if (!waiting.size) server.close();
    });
    return;
  }
  res.writeHead(404).end();
});
server.listen(4599, "127.0.0.1", () => console.log("open http://127.0.0.1:4599/ in a browser to render the share pictures"));
