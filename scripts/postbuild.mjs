#!/usr/bin/env node
// Post-build step for the static export in out/ (run by `npm run build` after `next build`).
//  a. Directory URLs: for every X.html that has a sibling directory X/ (Next 16 emits one per route for its
//     segment RSC payloads), copy it to X/index.html, so /work/ (and any host that redirects /X to /X/) serves
//     the page instead of a 404.
//  b. Strict CSP: hash every inline <script> of each HTML file and insert a <meta http-equiv=CSP> at the top of
//     <head> (right after <meta charset>, which must stay within the first 1024 bytes; everything that can
//     load or run code comes after the CSP meta).
//  c. Self-check: exit non-zero if any inline script is not covered by its page's CSP, the CSP meta is not at the
//     top of <head>, an expected file is missing, or a file from the old static site leaked into out/.
// Node built-ins only.
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { buildCsp } from "./csp.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "out");

const EXPECTED_FILES = [
  "index.html",
  "404.html",
  "about.html",
  "record.html",
  "colophon.html",
  "work.html",
  "work/index.html",
  "work/sentiment.html",
  "work/agents.html",
  "CNAME",
  ".nojekyll",
  "robots.txt",
  "sitemap.xml",
  "resume.pdf",
  "theme.js",
  "favicon.svg",
  "og.png",
  // Old résumé URL kept alive on purpose (links already out in the world).
  "assets/docs/Abhay_Kumar_Resume.pdf",
];

// The only files allowed under out/assets/ (everything else there would be the old site leaking in).
const ALLOWED_UNDER_ASSETS = new Set(["assets/docs/Abhay_Kumar_Resume.pdf"]);

const errors = [];
const fail = (msg) => errors.push(msg);

function walk(dir) {
  const files = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files.push(...walk(p));
    else files.push(p);
  }
  return files;
}

const rel = (p) => relative(OUT, p).split(sep).join("/");

// ---------- HTML helpers (Next's output is regular; a small tokenizer is enough and keeps bytes intact) ----------

// Attributes may contain quoted ">"; match quoted values as units.
const SCRIPT_RE = /<script\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/script\s*>/gi;
const CSP_META_RE = /<meta\s+http-equiv=(["'])Content-Security-Policy\1[^>]*>/gi;

function attr(attrs, name) {
  const m = new RegExp(`(?:^|\\s)${name}(?:\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+)))?(?=\\s|$|/)`, "i").exec(attrs);
  if (!m) return null;
  return m[1] ?? m[2] ?? m[3] ?? "";
}

// A classic or module script runs when type is absent/empty or a JavaScript MIME type; "module", "importmap"
// and "speculationrules" are also governed by script-src. Any other type is a data block the browser never
// executes (application/json, application/ld+json, text/plain...), so it needs no hash.
const JS_MIME = new Set([
  "application/ecmascript", "application/javascript", "application/x-ecmascript", "application/x-javascript",
  "text/ecmascript", "text/javascript", "text/javascript1.0", "text/javascript1.1", "text/javascript1.2",
  "text/javascript1.3", "text/javascript1.4", "text/javascript1.5", "text/jscript", "text/livescript",
  "text/x-ecmascript", "text/x-javascript",
]);
function isExecutable(attrs) {
  const type = attr(attrs, "type");
  if (type === null) return true;
  const t = type.trim().toLowerCase();
  return t === "" || JS_MIME.has(t) || t === "module" || t === "importmap" || t === "speculationrules";
}

function inlineScripts(html) {
  const out = [];
  for (const m of html.matchAll(SCRIPT_RE)) {
    const attrs = m[1];
    if (attr(attrs, "src") !== null) continue;
    if (!isExecutable(attrs)) continue;
    out.push(m[2]);
  }
  return out;
}

// CSP hashes the element's text as the parser produced it: raw text (no entity decoding), newlines normalised
// to LF, encoded as UTF-8.
function hashScript(text) {
  const normalised = text.replace(/\r\n?/g, "\n");
  return `'sha256-${createHash("sha256").update(normalised, "utf8").digest("base64")}'`;
}

const HEAD_OPEN_RE = /<head(?:\s[^>]*)?>/i;
const CHARSET_RE = /^\s*<meta\s+charset=["']?utf-8["']?\s*\/?>/i;

function injectCsp(html, file) {
  html = html.replace(CSP_META_RE, ""); // idempotent re-runs
  const head = HEAD_OPEN_RE.exec(html);
  if (!head) {
    fail(`${file}: no <head>`);
    return html;
  }
  const hashes = [...new Set(inlineScripts(html).map(hashScript))];
  const policy = buildCsp(hashes);
  if (/["&<>]/.test(policy)) throw new Error("CSP policy contains characters that need escaping");
  const meta = `<meta http-equiv="Content-Security-Policy" content="${policy}"/>`;
  let at = head.index + head[0].length;
  const charset = CHARSET_RE.exec(html.slice(at));
  if (charset) at += charset[0].length;
  return html.slice(0, at) + meta + html.slice(at);
}

// ---------- checks ----------

function parseCsp(html) {
  const m = /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"\s*\/?>/i.exec(html);
  return m ? { policy: m[1], index: m.index, end: m.index + m[0].length } : null;
}

function checkHtml(html, file) {
  const csp = parseCsp(html);
  if (!csp) return fail(`${file}: no CSP meta`);
  if ((html.match(CSP_META_RE) || []).length !== 1) fail(`${file}: more than one CSP meta`);
  // First element in <head> (only <meta charset> may precede it).
  const head = HEAD_OPEN_RE.exec(html);
  if (!head) return fail(`${file}: no <head>`);
  let before = html.slice(head.index + head[0].length, csp.index);
  before = before.replace(CHARSET_RE, "");
  if (before.trim() !== "") fail(`${file}: CSP meta is not the first element in <head> (found ${JSON.stringify(before.slice(0, 60))})`);
  if (csp.index > 1024 * 4) fail(`${file}: CSP meta unexpectedly late in the document`);
  const charsetAt = html.search(/<meta\s+charset=/i);
  if (charsetAt < 0 || charsetAt > 1024) fail(`${file}: <meta charset> missing or not within the first 1024 bytes`);
  // script-src must have no unsafe-*; every executable inline script must be hashed.
  const scriptSrc = /(?:^|;)\s*script-src\s+([^;]*)/.exec(csp.policy)?.[1] ?? "";
  if (/'unsafe-(inline|eval)'|'strict-dynamic'/.test(scriptSrc)) fail(`${file}: script-src contains an unsafe keyword`);
  const allowed = new Set(scriptSrc.split(/\s+/));
  for (const s of inlineScripts(html)) {
    const h = hashScript(s);
    if (!allowed.has(h)) fail(`${file}: inline script ${h} (${JSON.stringify(s.slice(0, 50))}) not in its CSP`);
  }
  // Every script with src must be same-origin (script-src 'self' only).
  for (const m of html.matchAll(SCRIPT_RE)) {
    const src = attr(m[1], "src");
    if (src !== null && !src.startsWith("/")) fail(`${file}: non-root-relative script src ${src}`);
  }
  // Old-site markers.
  if (/assets\/(?:js|css)\//.test(html)) fail(`${file}: references old-site assets/js or assets/css`);
}

function oldSiteHtml() {
  const list = [];
  for (const name of readdirSync(ROOT)) if (name.endsWith(".html")) list.push(join(ROOT, name));
  const work = join(ROOT, "work");
  if (existsSync(work)) for (const name of readdirSync(work)) if (name.endsWith(".html")) list.push(join(work, name));
  return list.map((p) => readFileSync(p));
}

// ---------- run ----------

if (!existsSync(OUT)) {
  console.error("postbuild: out/ not found; run `next build` first.");
  process.exit(1);
}

// The old résumé URL serves the same file as /resume.pdf: copied here, so public/resume.pdf is the only copy to
// update and the two can never drift apart.
mkdirSync(join(OUT, "assets/docs"), { recursive: true });
copyFileSync(join(OUT, "resume.pdf"), join(OUT, "assets/docs/Abhay_Kumar_Resume.pdf"));

// a. X.html + X/ -> X/index.html
let copied = 0;
for (const file of walk(OUT)) {
  if (!file.endsWith(".html")) continue;
  const base = file.slice(0, -".html".length);
  const name = base.split(sep).pop();
  if (name.startsWith("_")) continue; // _not-found.html is Next's internal copy of 404.html
  if (existsSync(base) && statSync(base).isDirectory()) {
    copyFileSync(file, join(base, "index.html"));
    copied++;
  }
}

// b. CSP injection
const htmlFiles = walk(OUT).filter((f) => f.endsWith(".html"));
for (const file of htmlFiles) {
  const html = readFileSync(file, "utf8");
  writeFileSync(file, injectCsp(html, rel(file)));
}

// c. Self-check (re-reads what was written)
for (const file of htmlFiles) checkHtml(readFileSync(file, "utf8"), rel(file));

for (const f of EXPECTED_FILES) if (!existsSync(join(OUT, f))) fail(`missing expected file out/${f}`);

const oldHtml = oldSiteHtml();
for (const file of walk(OUT)) {
  const r = rel(file);
  if (r.startsWith("assets/") && !ALLOWED_UNDER_ASSETS.has(r)) fail(`old-site file leaked into out/: ${r}`);
  if (r.endsWith(".html")) {
    const buf = readFileSync(file);
    if (oldHtml.some((o) => o.equals(buf))) fail(`out/${r} is byte-identical to an old-site HTML file`);
  }
}

if (errors.length) {
  console.error(`postbuild: ${errors.length} problem(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`postbuild: ${copied} directory index copies, CSP injected and verified in ${htmlFiles.length} HTML files.`);
