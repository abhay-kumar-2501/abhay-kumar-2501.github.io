#!/usr/bin/env node
// Post-build step for the static export in out/ (run by `npm run build` after `next build`).
//  a. Directory URLs: for every X.html that has a sibling directory X/ (Next 16 emits one per route for its
//     segment RSC payloads), copy it to X/index.html, so /work/ (and any host that redirects /X to /X/) serves
//     the page instead of a 404.
//  b. Strict CSP: hash every inline <script> of each HTML file and insert a <meta http-equiv=CSP> at the top of
//     <head> (right after <meta charset>, which must stay within the first 1024 bytes; everything that can
//     load or run code comes after the CSP meta).
//  c. Self-check: exit non-zero if any inline script is not covered by its page's CSP, the CSP meta is not at the
//     top of <head>, an expected file is missing, a file from the old static site leaked into out/, or a page
//     shows a banned punctuation character in its visible text, title, description or an aria-label/alt/title
//     attribute (the site's copy rule; scripts and data blocks are not checked).
//  d. Next's internal /_not-found route is deleted (404.html is the one 404 page; the copy would answer 200).
//  Old share and icon URLs (/resume.pdf, /assets/og.png, /assets/favicon.svg, /assets/docs/Abhay_Kumar_Resume.pdf)
//  are kept alive by copying the current files there; the résumé copies must be byte-identical.
// Node built-ins only.
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { CSP_POLICY_TEMPLATE, buildCsp } from "./csp.mjs";
// Node 24 strips the types; tools.ts has no imports, so this is the same list the live window allows.
import { FRAME_ORIGINS } from "../src/lib/tools.ts";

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
  "Abhay_Kumar_Resume.pdf",
  "resume.pdf",
  "theme.js",
  "favicon.svg",
  "apple-touch-icon.png",
  "og.png",
  // Old URLs kept alive on purpose (links and link previews already out in the world).
  "assets/docs/Abhay_Kumar_Resume.pdf",
  "assets/og.png",
  "assets/favicon.svg",
];

// The only files allowed under out/assets/ (everything else there would be the old site leaking in).
const ALLOWED_UNDER_ASSETS = new Set(["assets/docs/Abhay_Kumar_Resume.pdf", "assets/og.png", "assets/favicon.svg"]);

// Old URL -> current file in out/.
const LEGACY_COPIES = [
  ["Abhay_Kumar_Resume.pdf", "resume.pdf"],
  ["Abhay_Kumar_Resume.pdf", "assets/docs/Abhay_Kumar_Resume.pdf"],
  ["og.png", "assets/og.png"],
  ["favicon.svg", "assets/favicon.svg"],
];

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
  // Copy rule: none of BANNED in anything a visitor sees or hears (text, <title>, meta descriptions, aria-label,
  // alt, title and placeholder attributes). U+2212 (the minus sign of a number) is allowed.
  for (const { where, text } of visibleStrings(html)) {
    const m = BANNED.exec(text);
    if (m) fail(`${file}: banned character U+${m[0].codePointAt(0).toString(16).toUpperCase().padStart(4, "0")} in ${where} near ${JSON.stringify(text.slice(Math.max(0, m.index - 40), m.index + 10))}`);
  }
}

// ---------- visible-text check ----------

// em dash, en dash, ellipsis, curly single and double quotes (also the low and reversed forms), dagger, section
// sign, arrows, multiplication sign, almost-equal, plus-minus, tilde, middle dot.
const BANNED = /[\u2014\u2013\u2026\u2018\u2019\u201A\u201B\u201C\u201D\u201E\u201F\u2020\u00A7\u2192\u2190\u00D7\u2248\u00B1~\u00B7]/;
const NAMED_ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00A0" };
const decode = (t) =>
  t
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => NAMED_ENTITIES[n.toLowerCase()] ?? m);

/** The strings a visitor sees or hears: body text, <title>, meta description and social titles, and a few attributes. */
function visibleStrings(html) {
  const out = [];
  const noCode = html.replace(SCRIPT_RE, "").replace(/<style\b[\s\S]*?<\/style\s*>/gi, "").replace(/<!--[\s\S]*?-->/g, "");
  const title = /<title>([\s\S]*?)<\/title>/i.exec(noCode);
  if (title) out.push({ where: "<title>", text: decode(title[1]) });
  for (const m of noCode.matchAll(/<meta\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi)) {
    const key = attr(m[1], "name") ?? attr(m[1], "property");
    if (key && /^(description|og:title|og:description|og:image:alt|twitter:title|twitter:description|twitter:image:alt)$/i.test(key)) {
      out.push({ where: `meta ${key}`, text: decode(attr(m[1], "content") ?? "") });
    }
  }
  for (const m of noCode.matchAll(/<[a-z][\w:-]*((?:[^>"']|"[^"]*"|'[^']*')*)>/gi)) {
    for (const name of ["aria-label", "aria-description", "alt", "title", "placeholder"]) {
      const v = attr(m[1], name);
      if (v) out.push({ where: `${name} attribute`, text: decode(v) });
    }
  }
  const body = noCode.replace(/<head\b[\s\S]*?<\/head\s*>/i, "").replace(/<[^>]*>/g, " ");
  out.push({ where: "page text", text: decode(body) });
  return out;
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

// Old URLs serve the same files as their current ones: copied here, so public/ holds the only copy to update and
// the two can never drift apart.
for (const [from, to] of LEGACY_COPIES) {
  mkdirSync(dirname(join(OUT, to)), { recursive: true });
  copyFileSync(join(OUT, from), join(OUT, to));
}

// d. Next's internal /_not-found route: 404.html is the only 404 page (this copy would be served with 200).
for (const name of readdirSync(OUT)) if (name.startsWith("_not-found")) rmSync(join(OUT, name), { recursive: true, force: true });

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

// The live window's allowlist and the CSP's frame-src must name the same origins.
const frameSrc = (/frame-src\s+([^;]*)/.exec(CSP_POLICY_TEMPLATE)?.[1] ?? "").trim().split(/\s+/).sort();
if (frameSrc.join(" ") !== [...FRAME_ORIGINS].sort().join(" ")) {
  fail(`frame-src in scripts/csp.mjs (${frameSrc.join(" ")}) differs from FRAME_ORIGINS in src/lib/tools.ts`);
}

for (const f of EXPECTED_FILES) if (!existsSync(join(OUT, f))) fail(`missing expected file out/${f}`);
for (const [from, to] of LEGACY_COPIES) {
  if (existsSync(join(OUT, to)) && !readFileSync(join(OUT, from)).equals(readFileSync(join(OUT, to)))) {
    fail(`out/${to} differs from out/${from}`);
  }
}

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
