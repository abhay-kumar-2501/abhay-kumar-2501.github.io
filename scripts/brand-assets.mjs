#!/usr/bin/env node
// Brand assets: public/favicon.svg, public/apple-touch-icon.png and public/og.png. Run by hand after a design
// change (`node scripts/brand-assets.mjs`); the outputs are committed, the build does not run this.
//
// - favicon.svg: "AK" drawn as plain polygons (no font in an SVG favicon), ground-coloured on an ink square.
// - apple-touch-icon.png (180×180): the same mark, full-bleed (iOS rounds the corners), rasterised with sharp.
// - og.png (1200×630): name, one line and the real holdout chart (src/data/sentiment.json). The text is set in
//   Archivo, which only a browser can render here (sharp's librsvg ignores @font-face), so the script serves a
//   one-off page on 127.0.0.1:4599 that draws the SVG onto a canvas and posts the PNG back; open that URL in any
//   browser once `npm run dev` or `next build` has produced the font files in .next/. `--no-og` skips it.
import { createServer } from "node:http";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = join(ROOT, "public");

// Palette (src/app/globals.css, light theme).
const INK = "#1b241f";
const GROUND = "#f4f4ec";
const MUTED = "#49534c";
const BLUE = "#2f62ac";
const RED = "#ae2e2a";

// ---------- favicon ----------
// 64-unit square; cap height 30 (y 17 to 47); stems about 6 units, close to Archivo 600 at a narrow width.
const AK =
  "M9.5 47 17.2 17h6.9L31.8 47h-6.3l-1.5-6.3h-7.8L14.7 47Zm8.1-11.4h5.2L20.2 24.4Z" + // A with its counter
  "M34.6 17h6v12.2L48.6 17h7L46.8 29.6 56 47h-7l-6.5-12.6-1.9 2.6V47h-6Z"; // K

function markSvg({ radius }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${radius}" fill="${INK}"/><path fill="${GROUND}" fill-rule="evenodd" d="${AK}"/></svg>\n`;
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

const css = readdirSync(join(ROOT, ".next/static"), { recursive: true })
  .filter((f) => String(f).endsWith(".css"))
  .map((f) => readFileSync(join(ROOT, ".next/static", String(f)), "utf8"))
  .join("\n");
// The latin, upright Archivo file (the one whose unicode-range starts at U+00??).
const face = /@font-face\{font-family:Archivo;font-style:normal;[^}]*url\(\.\.\/media\/([^)]+\.woff2)\)[^}]*unicode-range:U\+\?\?/.exec(css);
if (!face) throw new Error("Archivo latin woff2 not found in .next/static; run `npm run dev` or `next build` first");
const fontB64 = readFileSync(join(ROOT, ".next/static/media", face[1])).toString("base64");

const font = (size, weight, stretch) =>
  `font-family="Archivo" font-size="${size}" font-weight="${weight}" style="font-stretch:${stretch}%"`;

const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs><style>@font-face{font-family:Archivo;font-style:normal;font-weight:100 900;font-stretch:62% 125%;src:url(data:font/woff2;base64,${fontB64}) format("woff2")}</style></defs>
<rect width="1200" height="630" fill="${GROUND}"/>
<text x="80" y="250" ${font(112, 600, 72)} letter-spacing="-2" fill="${INK}">Abhay Kumar</text>
<text x="80" y="318" ${font(36, 400, 100)} fill="${MUTED}">Finance and economics, Penn State, class of 2028</text>
<line x1="${box.x}" x2="${box.x + box.w}" y1="${sy(1).toFixed(1)}" y2="${sy(1).toFixed(1)}" stroke="${MUTED}" stroke-width="1.5" stroke-dasharray="6 6"/>
<path d="${line(1)}" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
<path d="${line(2)}" fill="none" stroke="${BLUE}" stroke-width="3" stroke-linejoin="round"/>
<text x="${box.x + box.w + 14}" y="${(sy(last[1]) + 9).toFixed(1)}" ${font(26, 600, 100)} fill="${INK}">${pct(bhEnd)}</text>
<text x="${box.x + box.w + 14}" y="${(sy(last[2]) + 9).toFixed(1)}" ${font(26, 600, 100)} fill="${RED}">${pct(stEnd)}</text>
</svg>
`;

const page = `<!doctype html><meta charset="utf-8"><title>og.png</title><body style="margin:0">
<canvas id="c" width="1200" height="630" style="width:600px"></canvas><p id="s">Rendering…</p>
<script type="module">
const svg = await (await fetch("/og.svg")).text();
const ff = new FontFace("Archivo", "url(data:font/woff2;base64,${fontB64})", { weight: "100 900", stretch: "62% 125%" });
await ff.load();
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
