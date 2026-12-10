#!/usr/bin/env node
// Brand assets: public/favicon.svg, public/apple-touch-icon.png and public/og.png. Run by hand after a design
// change (`node scripts/brand-assets.mjs`); the outputs are committed, the build does not run this.
//
// - favicon.svg: "AK" in Baskervville 600 (OFL), drawn as glyph outlines (no font in an SVG favicon), paper-coloured on an ink square.
// - apple-touch-icon.png (180×180): the same mark, full-bleed (iOS rounds the corners), rasterised with sharp.
// - og.png (1200×630): name, one line and the real holdout chart (src/data/sentiment.json). The text is set in
//   Baskervville (name) and Schibsted Grotesk (small text). Only a browser can render them here (sharp's librsvg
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
const serifB64 = await latinFont("Baskervville:wght@500", "Baskervville");
const sansB64 = await latinFont("Schibsted+Grotesk:wght@400..600", "Schibsted Grotesk");
const faceCss = `@font-face{font-family:"Baskervville";font-weight:500;src:url(data:font/woff2;base64,${serifB64}) format("woff2")}@font-face{font-family:"Schibsted Grotesk";font-weight:400 600;src:url(data:font/woff2;base64,${sansB64}) format("woff2")}`;

const serif = (size, weight) => `font-family="Baskervville" font-size="${size}" font-weight="${weight}"`;
const sans = (size, weight) => `font-family="Schibsted Grotesk" font-size="${size}" font-weight="${weight}"`;

const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs><style>${faceCss}</style></defs>
<rect width="1200" height="630" fill="${GROUND}"/>
<text x="80" y="250" ${serif(112, 500)} fill="${INK}">Abhay Kumar</text>
<text x="80" y="318" ${sans(36, 400)} fill="${MUTED}">Finance and economics, Penn State, class of 2028</text>
<text x="${box.x}" y="${box.y - 20}" ${sans(20, 400)} fill="${MUTED}">Our news-sentiment strategy vs buy and hold, 2024 to 2026</text>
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
for (const [name, b64, weight] of [["Baskervville", "${serifB64}", "500"], ["Schibsted Grotesk", "${sansB64}", "400 600"]]) {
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
