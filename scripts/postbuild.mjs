#!/usr/bin/env node
// Post-build step for the static export in out/ (run by `npm run build` after `next build`). In run order:
//  0. scripts/check-montecarlo.mjs checks the fan's model against pinned seeded values and history.
//  1. Old share and icon URLs (/resume.pdf, /assets/og.png, /assets/favicon.svg, /assets/docs/Abhay_Kumar_Resume.pdf)
//     are kept alive by copying the current files there (LEGACY_COPIES); the copies must be byte-identical.
//  2. Next's internal /_not-found route is deleted (404.html is the one 404 page; the copy would answer 200).
//  3. Directory URLs: for every X.html that has a sibling directory X/ (Next 16 emits one per route for its
//     segment RSC payloads), copy it to X/index.html, so /work/ (and any host that redirects /X to /X/) serves
//     the page instead of a 404.
//     Also written here: the REDIRECTS table (old path -> current page) as meta-refresh redirect pages, X.html and X/index.html.
//  4. Strict CSP: hash every inline <script> of each HTML file and insert a <meta http-equiv=CSP> at the top of
//     <head> (right after <meta charset>, which must stay within the first 1024 bytes; everything that can
//     load or run code comes after the CSP meta).
//  5. Self-check: exit non-zero if any inline script is not covered by its page's CSP, the CSP meta is not at the
//     top of <head>, a script src is not root-relative, an expected file is missing, a legacy copy differs from
//     its source, the CSP's frame-src is not 'none' (the site frames nothing), or a page shows a banned
//     punctuation character in its visible text, title, description or an aria-label/alt/title attribute (the
//     site's copy rule; scripts and data blocks are not checked), or a link to an app that sleeps (*.streamlit.app)
//     is the first link of its tool, has no wake note, or sits outside a tool's links.
//  6. Staleness warning (never fails the build): when CURRENTLY.asOf (src/lib/site.ts, read from the footer's status
//     line's data-now-as-of attribute in out/index.html) is more than 120 days old.
// Every HTML file is read once, gets its CSP, is checked in memory and is written once (files run in parallel).
// Node built-ins only.
import { createHash } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { CSP_POLICY_TEMPLATE, buildCsp } from "./csp.mjs";
// 0. The fan's model check runs first (imported for its side effect; it exits non-zero on a miss).
import "./check-montecarlo.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "out");

// Every page route except Home (keep in step with PAGES and CASES in src/lib/site.ts; the sitemap check below
// fails the build if a sitemap URL has no page here). Each must exist as X.html and as its directory copy
// X/index.html (step 3).
const PAGE_ROUTES = ["work", "work/sentiment", "work/agents", "work/veritas", "experience", "about", "colophon"];
// Tools' own short addresses: front pages no other page links to, so noindex and not in the sitemap (checked below).
const FRONT_ROUTES = ["veritas", "riverbank"];

const EXPECTED_FILES = [
  "index.html",
  "404.html",
  ...[...PAGE_ROUTES, ...FRONT_ROUTES].flatMap((route) => [`${route}.html`, `${route}/index.html`]),
  "record.html",
  "record/index.html",
  "meridian.html",
  "meridian/index.html",
  "CNAME",
  ".nojekyll",
  "robots.txt",
  "sitemap.xml",
  "Abhay_Kumar_Resume.pdf",
  "resume.pdf",
  "theme.js",
  "record-redirect.js",
  "favicon.svg",
  "apple-touch-icon.png",
  "og.png",
  "og-sentiment.png",
  // Old URLs kept alive on purpose (links and link previews already out in the world).
  "assets/docs/Abhay_Kumar_Resume.pdf",
  "assets/og.png",
  "assets/favicon.svg",
];

// Old URL -> current file in out/.
const LEGACY_COPIES = [
  ["Abhay_Kumar_Resume.pdf", "resume.pdf"],
  ["Abhay_Kumar_Resume.pdf", "assets/docs/Abhay_Kumar_Resume.pdf"],
  ["og.png", "assets/og.png"],
  ["favicon.svg", "assets/favicon.svg"],
];

// Paths (no extension) that redirect to a current page, old addresses and short ones: one line each. `label` names the target in the
// page's title and link. Written as X.html and X/index.html so they answer with or without a trailing slash; not in
// the sitemap.
const REDIRECTS = [
  { from: "record", to: "/experience", label: "Experience" },
  // MERIDIAN's site is its own repository, served at /meridian-site/.
  { from: "meridian", to: "/meridian-site/", label: "MERIDIAN" },
  // Hosted elsewhere, so `to` is a full address. Unlisted on purpose: do not link it from any page or the sitemap.
  { from: "approach-atlas", to: "https://approach-atlas.pages.dev/", label: "Approach Atlas" },
  // Hosted on Cloudflare Pages; Work links to this address (the tool registry in src/lib/tools.ts).
  {
    from: "blue-sky-alibi",
    to: "https://blue-sky-alibi.pages.dev/",
    label: "Blue Sky Alibi",
    // Link previews read this page, not the target, so it carries the project's own share tags (copied word for word
    // from blue-sky-alibi.pages.dev; the picture stays hot-linked there so it follows the project's card).
    share: {
      title: "Blue Sky Alibi",
      description:
        "Flight delays where the airline gave weather as the reason, checked against the weather reports from both airports.",
      url: "https://abhay-kumar.com/blue-sky-alibi/",
      image: "https://blue-sky-alibi.pages.dev/share-card.png",
      imageAlt:
        "Blue Sky Alibi. The delay code said weather. Both airports reported clear conditions. About 14 in every 100 weather delays were clear at both airports.",
    },
  },
];

const esc = (v) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
// Share tags for a redirect whose target has its own preview (REDIRECTS `share`); empty otherwise.
const shareTags = (m) =>
  m
    ? [
        ["name", "description", m.description],
        ["property", "og:title", m.title],
        ["property", "og:description", m.description],
        ["property", "og:site_name", m.title],
        ["property", "og:type", "article"],
        ["property", "og:url", m.url],
        ["property", "og:image", m.image],
        ["property", "og:image:type", "image/png"],
        ["property", "og:image:width", "1200"],
        ["property", "og:image:height", "630"],
        ["property", "og:image:alt", m.imageAlt],
        ["name", "twitter:card", "summary_large_image"],
        ["name", "twitter:title", m.title],
        ["name", "twitter:description", m.description],
        ["name", "twitter:image", m.image],
        ["name", "twitter:image:alt", m.imageAlt],
      ]
        .map(([k, n, v]) => `<meta ${k}="${n}" content="${esc(v)}"/>`)
        .join("")
    : "";

const redirectHtml = ({ to, label, share }) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"/><title>${share ? share.title : `${label} | Abhay Kumar`}</title>${shareTags(share)}<meta name="viewport" content="width=device-width, initial-scale=1"/><meta name="robots" content="noindex"/><link rel="canonical" href="${new URL(to, "https://abhay-kumar.com").href}"/><link rel="icon" href="/favicon.svg" type="image/svg+xml"/><script src="/record-redirect.js"></script><noscript><meta http-equiv="refresh" content="0; url=${to}"/></noscript></head><body><p>Go to <a href="${to}">${label}</a>.</p></body></html>
`;

const errors = [];
const fail = (msg) => errors.push(msg);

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
  checkSleepingApps(html, file);
  // Copy rule: none of BANNED in anything a visitor sees or hears (text, <title>, meta descriptions, aria-label,
  // alt, title and placeholder attributes). U+2212 (the minus sign of a number) is allowed.
  for (const { where, text } of visibleStrings(html)) {
    const m = BANNED.exec(text);
    if (m) fail(`${file}: banned character U+${m[0].codePointAt(0).toString(16).toUpperCase().padStart(4, "0")} in ${where} near ${JSON.stringify(text.slice(Math.max(0, m.index - 40), m.index + 10))}`);
  }
}

// ---------- sleeping apps ----------

// Apps on *.streamlit.app go to sleep and stay asleep until the visitor presses a button, so a visitor must always meet
// a page that loads first. Every link to one sits in a tool's links (<ToolLinks>: data-tool-links, which holds no
// nested <div>), after another link and with the note that says what to press (data-wake-note).
const TOOL_LINKS_RE = /<div\b(?=[^>]*\sdata-tool-links\b)[^>]*>([\s\S]*?)<\/div\s*>/gi;
const sleeps = (href) => /^(?:https?:)?\/\/(?:[^/?#]*[.@])?streamlit\.app(?=[.:/?#]|$)/i.test(href.trim());
const linkHrefs = (html) =>
  [...html.matchAll(/<a\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi)].map((m) => decode(attr(m[1], "href") ?? "")).filter(Boolean);

function checkSleepingApps(html, file) {
  let covered = 0;
  for (const [, group] of html.matchAll(TOOL_LINKS_RE)) {
    const hrefs = linkHrefs(group);
    const asleep = hrefs.filter(sleeps);
    if (asleep.length === 0) continue;
    covered += asleep.length;
    if (sleeps(hrefs[0])) fail(`${file}: ${asleep[0]} goes to sleep and is the first link of its tool; give the tool a fallback in src/lib/tools.ts`);
    if (!/\sdata-wake-note\b/.test(group)) fail(`${file}: ${asleep[0]} goes to sleep and has no wake note beside it`);
  }
  const all = linkHrefs(html).filter(sleeps);
  if (all.length !== covered) fail(`${file}: ${all.length - covered} link(s) to a sleeping app outside a tool's links; use <ToolLinks>`);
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

// ---------- run ----------

if (!existsSync(OUT)) {
  console.error("postbuild: out/ not found; run `next build` first.");
  process.exit(1);
}

const at = (p) => join(OUT, p);

// 1. Old URLs serve the same files as their current ones: copied here, so public/ holds the only copy to update and
// the two can never drift apart. (Sources are never destinations, so the copies are independent.)
await Promise.all(
  LEGACY_COPIES.map(async ([from, to]) => {
    await mkdir(dirname(at(to)), { recursive: true });
    await copyFile(at(from), at(to));
  }),
);

// 2. Next's internal /_not-found route: 404.html is the only 404 page (this copy would be served with 200).
await Promise.all(
  readdirSync(OUT)
    .filter((name) => name.startsWith("_not-found"))
    .map((name) => rm(at(name), { recursive: true, force: true })),
);

// 3. X.html + X/ -> X/index.html. One scan of out/; the directory set decides which pages have a sibling directory.
const entries = readdirSync(OUT, { recursive: true, withFileTypes: true });
const dirs = new Set(entries.filter((e) => e.isDirectory()).map((e) => join(e.parentPath, e.name)));
const htmlFiles = new Set(entries.filter((e) => e.isFile() && e.name.endsWith(".html")).map((e) => join(e.parentPath, e.name)));
const indexCopies = [...htmlFiles].filter((file) => {
  const base = file.slice(0, -".html".length);
  return !base.split(sep).pop().startsWith("_") && dirs.has(base); // _not-found.html is Next's internal copy of 404.html
});
await Promise.all(
  indexCopies.map((file) => {
    const target = join(file.slice(0, -".html".length), "index.html");
    htmlFiles.add(target);
    return copyFile(file, target);
  }),
);

// 3b. Redirect pages (public/record-redirect.js keeps the #hash and query; the meta refresh is the no-script fallback).
await Promise.all(
  REDIRECTS.map(async (r) => {
    const html = redirectHtml(r);
    await mkdir(at(r.from), { recursive: true });
    await Promise.all([writeFile(at(`${r.from}.html`), html), writeFile(at(`${r.from}/index.html`), html)]);
    htmlFiles.add(at(`${r.from}.html`));
    htmlFiles.add(at(`${r.from}/index.html`));
  }),
);

// 4 + 5. CSP injection and self-check, one read and one write per file; the checks run on the exact text written.
const indexPath = at("index.html");
let indexHtml = "";
await Promise.all(
  [...htmlFiles].map(async (file) => {
    const html = injectCsp(await readFile(file, "utf8"), rel(file));
    checkHtml(html, rel(file));
    if (file === indexPath) indexHtml = html;
    await writeFile(file, html);
  }),
);

// The site frames nothing: frame-src stays 'none'.
const frameSrc = (/frame-src\s+([^;]*)/.exec(CSP_POLICY_TEMPLATE)?.[1] ?? "").trim();
if (frameSrc !== "'none'") fail(`frame-src in scripts/csp.mjs is ${frameSrc}; it should be 'none'`);

for (const f of EXPECTED_FILES) if (!existsSync(at(f))) fail(`missing expected file out/${f}`);
// Every sitemap URL is a page listed in PAGE_ROUTES (or Home), so the list above cannot fall behind the routes.
if (existsSync(at("sitemap.xml"))) {
  const sitemap = await readFile(at("sitemap.xml"), "utf8");
  for (const [, loc] of sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)) {
    const route = new URL(loc).pathname.replace(/^\/+|\/+$/g, "");
    if (route !== "" && !PAGE_ROUTES.includes(route)) fail(`sitemap.xml lists /${route}, which is not in PAGE_ROUTES`);
  }
}
await Promise.all(
  LEGACY_COPIES.map(async ([from, to]) => {
    if (existsSync(at(to)) && !(await readFile(at(from))).equals(await readFile(at(to)))) fail(`out/${to} differs from out/${from}`);
  }),
);

// The tools' front pages stay out of search engines.
for (const route of FRONT_ROUTES) {
  const html = existsSync(at(`${route}.html`)) ? await readFile(at(`${route}.html`), "utf8") : "";
  if (html && !/<meta name="robots" content="[^"]*noindex/.test(html)) fail(`${route}.html is a tool's front page and must be noindex`);
}

// 6. CURRENTLY staleness: a warning only. The footer's status line is honest only while CURRENTLY is kept up to date.
const NOW_MAX_AGE_DAYS = 120;
const asOf = /data-now-as-of="(\d{4}-\d{2}-\d{2})"/.exec(indexHtml)?.[1];
if (!asOf) {
  console.warn("postbuild: warning: no data-now-as-of in out/index.html; the CURRENTLY staleness check was skipped.");
} else {
  const ageDays = Math.floor((Date.now() - Date.parse(`${asOf}T00:00:00Z`)) / 86_400_000);
  if (ageDays > NOW_MAX_AGE_DAYS) {
    console.warn(
      `postbuild: warning: CURRENTLY.asOf is ${asOf}, ${ageDays} days ago (over ${NOW_MAX_AGE_DAYS}). Check CURRENTLY in src/lib/site.ts and move asOf forward.`
    );
  }
}

if (errors.length) {
  console.error(`postbuild: ${errors.length} problem(s):`);
  for (const e of errors.sort()) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`postbuild: ${indexCopies.length} directory index copies, CSP injected and verified in ${htmlFiles.size} HTML files.`);
