#!/usr/bin/env node
// Tiny static server for out/ that resolves URLs the way GitHub Pages does, for local checks of the export:
//   /path/      -> path/index.html
//   /path       -> the exact file, else path.html, else (a directory) 301 to /path/
//   otherwise   -> 404.html with status 404
// Usage: node scripts/serve-out.mjs [port]   (default 4173). No dependencies.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "out");
const PORT = Number(process.argv[2] || process.env.PORT || 4173);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".pdf": "application/pdf",
  ".woff2": "font/woff2",
  ".map": "application/json; charset=utf-8",
};

const isFile = (p) => existsSync(p) && statSync(p).isFile();
const isDir = (p) => existsSync(p) && statSync(p).isDirectory();

function send(res, status, file) {
  res.writeHead(status, { "Content-Type": TYPES[extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
  createReadStream(file).pipe(res);
}

createServer((req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://x").pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  const target = normalize(join(OUT, pathname));
  if (target !== OUT && !target.startsWith(OUT + sep)) {
    res.writeHead(403).end();
    return;
  }
  const notFound = () => send(res, 404, join(OUT, "404.html"));

  if (pathname.endsWith("/")) {
    const index = join(target, "index.html");
    return isFile(index) ? send(res, 200, index) : notFound();
  }
  if (isFile(target)) return send(res, 200, target);
  if (isFile(target + ".html")) return send(res, 200, target + ".html");
  if (isDir(target) && isFile(join(target, "index.html"))) {
    res.writeHead(301, { Location: pathname + "/" }).end();
    return;
  }
  return notFound();
}).listen(PORT, () => console.log(`serving out/ on http://localhost:${PORT}`));
