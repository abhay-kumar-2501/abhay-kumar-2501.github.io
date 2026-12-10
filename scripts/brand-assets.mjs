#!/usr/bin/env node
// Brand assets: public/favicon.svg, public/apple-touch-icon.png and public/og.png. Run by hand after a design
// change (`node scripts/brand-assets.mjs`); the outputs are committed, the build does not run this.
//
// - favicon.svg: "AK" in Source Serif 4 600, drawn as glyph outlines (no font in an SVG favicon), paper-coloured on an ink square.
// - apple-touch-icon.png (180×180): the same mark, full-bleed (iOS rounds the corners), rasterised with sharp.
// - og.png (1200×630): name, one line and the real holdout chart (src/data/sentiment.json). The text is set in
//   Source Serif 4 (name) and Schibsted Grotesk (small text). Only a browser can render them here (sharp's librsvg
//   ignores @font-face), so the script downloads the two latin woff2 files from Google Fonts (a plain font
//   request, nothing about the site is sent) and serves a one-off page on 127.0.0.1:4599 that draws the SVG onto
//   a canvas and posts the PNG back; open that URL in any browser. `--no-og` skips it.
import { createServer } from "node:http";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = join(ROOT, "public");

// Palette (src/app/globals.css, light theme).
const INK = "#191e28";
const GROUND = "#f8f4ec";
const MUTED = "#4f545d";
const BLUE = "#2f5da0";
const RED = "#a3322c";

// ---------- favicon ----------
// 64-unit square; "AK" in Source Serif 4 at weight 600 (the site's wordmark face), cap height 25, centred. The outlines
// are the glyph paths of the static 600 instance (fonts.googleapis.com, "AK" subset), converted once to path data, so no
// font is needed to draw the icon. Paper letters on an ink square.
const AK =
  "M15.55 44.5L7.84 44.5L7.84 43.15L11.21 42.67L11.92 42.67L15.55 43.15L15.55 44.5M11.73 44.5L10.09 44.5L18.4 19.5L20.98 19.5L29.36 44.5L24.68 44.5L17.95 23.24L18.62 23.24L18.47 23.77L11.73 44.5M24.23 36.49L13.79 36.49L13.79 34.92L24.23 34.92L24.23 36.49M31.31 44.5L20.98 44.5L20.98 43.19L25.28 42.67L27.23 42.67L31.31 43.19L31.31 44.5M40.66 44.5L36.1 44.5Q36.17 42.78 36.19 40.83Q36.21 38.89 36.21 36.85Q36.21 34.81 36.21 32.86L36.21 32.86L36.21 31.21Q36.21 29.27 36.21 27.27Q36.21 25.26 36.19 23.32Q36.17 21.37 36.1 19.65L36.1 19.65L40.66 19.65Q40.63 21.37 40.59 23.32Q40.55 25.26 40.55 27.27Q40.55 29.27 40.55 31.21L40.55 31.21L40.55 33.24Q40.55 34.96 40.55 36.9Q40.55 38.85 40.59 40.79Q40.63 42.74 40.66 44.5L40.66 44.5M43.55 44.5L33.14 44.5L33.14 43.15L37.78 42.63L39.09 42.63L43.55 43.15L43.55 44.5M37.78 21.52L33.14 21L33.14 19.65L43.66 19.65L43.66 21L39.09 21.52L37.78 21.52M56.16 44.5L46.46 44.5L46.46 43.15L50.81 42.63L52 42.63L56.16 43.15L56.16 44.5M50.66 21.56L47.03 21L47.03 19.65L55.37 19.65L55.37 21L51.48 21.52L50.66 21.56M53.46 19.65L38.34 38.32L38.23 35.85L38.61 35.85L39.62 34.58L51.44 19.65L53.46 19.65M54.59 44.5L49.76 44.5L43.02 31.29L45.75 27.96L54.59 44.5";

function markSvg({ radius }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${radius}" fill="${INK}"/><path fill="${GROUND}" d="${AK}"/></svg>\n`;
}

writeFileSync(join(PUBLIC, "favicon.svg"), markSvg({ radius: 12 }));
await sharp(Buffer.from(markSvg({ radius: 0 })), { density: 300 })
  .resize(180, 180)
  .png()
  .toFile(join(PUBLIC, "apple-touch-icon.png"));
console.log("wrote public/favicon.svg, public/apple-touch-icon.png");

if (process.argv.includes("--no-og")) process.exit(0);

// ---------- og image ----------
const data = JSON.parse(readFileSync(join(ROOT, "src/data/sentiment.json"), "utf8"));
const rows = data.holdout.rows; // [year, buy_hold, strategy], growth of $1
const box = { x: 600, y: 396, w: 430, h: 170 }; // plot; end labels sit to its right (to x = 1120)
const xs = rows.map((r) => r[0]);
const ys = rows.flatMap((r) => [r[1], r[2]]);
const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
const [y0, y1] = [Math.min(...ys, 1), Math.max(...ys)];
const sx = (v) => box.x + ((v - x0) / (x1 - x0)) * box.w;
const sy = (v) => box.y + box.h - ((v - y0) / (y1 - y0)) * box.h;
const line = (col) => rows.map((r, i) => `${i ? "L" : "M"}${sx(r[0]).toFixed(1)} ${sy(r[col]).toFixed(1)}`).join("");
const last = rows[rows.length - 1];
const pct = (v) => `${v < 0 ? "−" : "+"}${Math.abs(v * 100).toFixed(2)}%`;
const bhEnd = last[1] - 1;
const stEnd = last[2] - 1;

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
const serifB64 = await latinFont("Source+Serif+4:opsz,wght@8..60,500", "Source Serif 4");
const sansB64 = await latinFont("Schibsted+Grotesk:wght@400..600", "Schibsted Grotesk");
const faceCss = `@font-face{font-family:"Source Serif 4";font-weight:500;src:url(data:font/woff2;base64,${serifB64}) format("woff2")}@font-face{font-family:"Schibsted Grotesk";font-weight:400 600;src:url(data:font/woff2;base64,${sansB64}) format("woff2")}`;

const serif = (size, weight) => `font-family="Source Serif 4" font-size="${size}" font-weight="${weight}"`;
const sans = (size, weight) => `font-family="Schibsted Grotesk" font-size="${size}" font-weight="${weight}"`;

const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs><style>${faceCss}</style></defs>
<rect width="1200" height="630" fill="${GROUND}"/>
<text x="80" y="250" ${serif(112, 500)} letter-spacing="-2" fill="${INK}">Abhay Kumar</text>
<text x="80" y="318" ${sans(36, 400)} fill="${MUTED}">Finance and economics, Penn State, class of 2028</text>
<line x1="${box.x}" x2="${box.x + box.w}" y1="${sy(1).toFixed(1)}" y2="${sy(1).toFixed(1)}" stroke="${MUTED}" stroke-width="1.5" stroke-dasharray="6 6"/>
<path d="${line(1)}" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
<path d="${line(2)}" fill="none" stroke="${BLUE}" stroke-width="3" stroke-linejoin="round"/>
<text x="${box.x + box.w + 14}" y="${(sy(last[1]) + 9).toFixed(1)}" ${sans(26, 600)} fill="${INK}">${pct(bhEnd)}</text>
<text x="${box.x + box.w + 14}" y="${(sy(last[2]) + 9).toFixed(1)}" ${sans(26, 600)} fill="${RED}">${pct(stEnd)}</text>
<text x="${box.x + box.w + 14}" y="${(sy(last[1]) - 24).toFixed(1)}" ${sans(20, 400)} fill="${MUTED}">Buy and hold</text>
<text x="${box.x + box.w + 14}" y="${(sy(last[2]) - 24).toFixed(1)}" ${sans(20, 400)} fill="${MUTED}">Our strategy</text>
</svg>
`;

const page = `<!doctype html><meta charset="utf-8"><title>og.png</title><body style="margin:0">
<canvas id="c" width="1200" height="630" style="width:600px"></canvas><p id="s">Rendering…</p>
<script type="module">
const svg = await (await fetch("/og.svg")).text();
for (const [name, b64, weight] of [["Source Serif 4", "${serifB64}", "500"], ["Schibsted Grotesk", "${sansB64}", "400 600"]]) {
  const ff = new FontFace(name, "url(data:font/woff2;base64," + b64 + ")", { weight });
  await ff.load();
  document.fonts.add(ff);
}
const img = new Image();
img.src = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
await img.decode();
await new Promise((r) => setTimeout(r, 300));
const c = document.getElementById("c");
c.getContext("2d").drawImage(img, 0, 0);
const blob = await new Promise((r) => c.toBlob(r, "image/png"));
await fetch("/og.png", { method: "POST", body: blob });
document.getElementById("s").textContent = "Saved public/og.png. You can close this tab.";
</script>`;

const server = createServer((req, res) => {
  if (req.method === "GET" && req.url === "/") return res.writeHead(200, { "content-type": "text/html" }).end(page);
  if (req.method === "GET" && req.url === "/og.svg") return res.writeHead(200, { "content-type": "image/svg+xml" }).end(ogSvg);
  if (req.method === "POST" && req.url === "/og.png") {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", async () => {
      const png = await sharp(Buffer.concat(chunks)).png({ compressionLevel: 9, palette: true, quality: 95 }).toBuffer();
      writeFileSync(join(PUBLIC, "og.png"), png);
      res.writeHead(204).end();
      console.log(`wrote public/og.png (${png.length} bytes)`);
      server.close();
    });
    return;
  }
  res.writeHead(404).end();
});
server.listen(4599, "127.0.0.1", () => console.log("open http://127.0.0.1:4599/ in a browser to render og.png"));
