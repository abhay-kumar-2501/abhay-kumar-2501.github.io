/**
 * The live tool window's registry and URL policy.
 * Ported from assets/js/live-dialog.js (AK.TOOLS, AK.toolFor, safeUrl, and the sandbox/allow logic in load()).
 *
 * Security model (unchanged from the old site):
 * - Only https URLs on an explicit origin allowlist are ever framed. The allowlist must match the CSP
 *   `frame-src` in scripts/csp.mjs exactly; anything else is refused and callers fall back to a plain link.
 * - Never `allow-top-navigation`, so nothing framed can navigate this page away.
 * - The six tools (the owner's own code) get forms, popups and downloads. Pages that are not tools (THON, Smeal)
 *   get only what a page needs to render, submit its own forms and open its links in a new tab.
 *   Note: the tools under abhay-kumar.com/ are same-origin with this site in production, so allow-scripts +
 *   allow-same-origin lets them reach this page: acceptable only because they are the owner's own code.
 * - Powerful features are denied to everything framed, except the camera for Riverbank's card scanner, and only
 *   for Riverbank's own origin (the browser still asks the visitor first).
 */

/** Origins that may be framed. Must equal `frame-src` in scripts/csp.mjs (postbuild checks it). */
export const FRAME_ORIGINS = [
  "https://abhay-kumar.com",
  "https://veritas-sec.streamlit.app",
  "https://tie-out.streamlit.app",
  "https://riverbank-ashen.vercel.app",
  "https://thon.org",
  "https://smeal.psu.edu",
] as const;

/** The site's own production origin. The tools under it are the owner's subsites (same-origin in production). */
export const SITE_ORIGIN = "https://abhay-kumar.com";

/** Riverbank is the only origin granted the camera (its card scanner). */
export const CAMERA_ORIGIN = "https://riverbank-ashen.vercel.app";

/** The Streamlit wake-up line (note: true). */
export const STREAMLIT_NOTE = "The app sleeps when idle, so the first load can take a minute.";

export type ToolId = "meridian" | "veritas" | "tie-out" | "lookthrough" | "riverbank" | "flight-deck";

export type Tool = {
  id: ToolId;
  name: string;
  /** One line, from the old command palette (assets/js/craft.js). */
  description: string;
  /** What the iframe loads. Always absolute: the subsites exist only on the production domain. */
  embed: string;
  /** The "Open in a new tab" URL. */
  open: string;
  /** true: the Streamlit wake-up line. A string: that text. false: no note. */
  note: boolean | string;
  /** Matching key for toolFor(): host + path prefix ("/" matches the whole host). */
  host: string;
  path: string;
  /** Served from https://abhay-kumar.com/<name>/ (same-origin with this site in production). */
  sameOrigin: boolean;
};

/** Every tool, in the old order. Copied from AK.TOOLS (work/index.html's data-live* attributes). */
export const TOOLS: readonly Tool[] = [
  {
    id: "meridian",
    name: "MERIDIAN",
    description: "Pick any US industry: where its businesses are and what a typical one earns",
    embed: "https://abhay-kumar.com/meridian-site/",
    open: "https://abhay-kumar.com/meridian-site/",
    note: false,
    host: "abhay-kumar.com",
    path: "/meridian-site",
    sameOrigin: true,
  },
  {
    id: "veritas",
    name: "VERITAS",
    description: "Do a company’s claims match its own numbers?",
    embed: "https://veritas-sec.streamlit.app/?embed=true",
    open: "https://veritas-sec.streamlit.app/",
    note: true,
    host: "veritas-sec.streamlit.app",
    path: "/",
    sameOrigin: false,
  },
  {
    id: "tie-out",
    name: "Tie-Out",
    description: "When two companies merge, how much do they really save?",
    embed: "https://tie-out.streamlit.app/?embed=true",
    open: "https://tie-out.streamlit.app/",
    note: true,
    host: "tie-out.streamlit.app",
    path: "/",
    sameOrigin: false,
  },
  {
    id: "lookthrough",
    name: "Lookthrough",
    description: "How much of a 401(k) rides on the AI data-center boom?",
    embed: "https://abhay-kumar.com/lookthrough/",
    open: "https://abhay-kumar.com/lookthrough/",
    note: false,
    host: "abhay-kumar.com",
    path: "/lookthrough",
    sameOrigin: true,
  },
  {
    id: "riverbank",
    name: "Riverbank",
    description: "A poker helper for home games",
    embed: "https://riverbank-ashen.vercel.app/",
    open: "https://riverbank-ashen.vercel.app/",
    note: false,
    host: "riverbank-ashen.vercel.app",
    path: "/",
    sameOrigin: false,
  },
  {
    id: "flight-deck",
    name: "Flight Deck",
    description:
      "Browser simulator of aircraft electrical, hydraulic, fuel and engine systems; six aircraft, checkrides",
    embed: "https://abhay-kumar.com/flight-deck/",
    open: "https://abhay-kumar.com/flight-deck/",
    note: "Large 3D models: give it a few seconds.",
    host: "abhay-kumar.com",
    path: "/flight-deck",
    sameOrigin: true,
  },
];

export type LivePage = { id: string; title: string; url: string; openUrl: string; note: boolean | string };

/** Pages that are not tools but open in the live window (record.js, home.js, about-play.js). */
export const LIVE_PAGES: readonly LivePage[] = [
  { id: "thon", title: "Penn State THON", url: "https://thon.org/", openUrl: "https://thon.org/", note: false },
  {
    id: "smeal",
    title: "Smeal College of Business",
    url: "https://smeal.psu.edu/",
    openUrl: "https://smeal.psu.edu/",
    note: false,
  },
];

export function toolById(id: string): Tool | undefined {
  return TOOLS.find((t) => t.id === id);
}

function parseHttps(href: string): URL | null {
  try {
    const u = new URL(href);
    return u.protocol === "https:" ? u : null;
  } catch {
    return null;
  }
}

/** The tool a URL belongs to (host + path prefix), as AK.toolFor did. https only. */
export function toolFor(href: string): Tool | undefined {
  const u = parseHttps(href);
  if (!u) return undefined;
  return TOOLS.find(
    (t) => u.host === t.host && (t.path === "/" || u.pathname === t.path || u.pathname.startsWith(t.path + "/")),
  );
}

/** An absolute https URL whose origin is on the frame allowlist, normalised; otherwise null. */
export function allowedUrl(href: string | undefined | null): string | null {
  if (!href) return null;
  const u = parseHttps(href);
  if (!u || u.username || u.password) return null;
  return (FRAME_ORIGINS as readonly string[]).includes(u.origin) ? u.href : null;
}

export const SANDBOX_TOOL = "allow-scripts allow-same-origin allow-forms allow-popups allow-downloads";
export const SANDBOX_PAGE = "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox";
const ALLOW_REST = "microphone 'none'; geolocation 'none'; payment 'none'; usb 'none'; display-capture 'none'";

export type LiveRequest = { title?: string; url: string; openUrl?: string; note?: boolean | string };

export type LiveTarget = {
  title: string;
  /** What the iframe loads (validated, normalised). */
  src: string;
  /** "Open in a new tab" (validated; falls back to src). */
  openUrl: string;
  /** host + path of openUrl, for the read-only URL display. */
  display: string;
  /** The note line's text, or null for none. */
  note: string | null;
  /** note === true: a Streamlit app that may still be waking after its shell loads. */
  sleepy: boolean;
  /** The tool this URL belongs to, if any. */
  tool: Tool | undefined;
  sandbox: string;
  allow: string;
};

/**
 * Validate a live-window request and work out the iframe's policy. Pure.
 * Returns null when the URL is not https or its origin is not on the allowlist: callers must then fall back to a
 * plain external link (or do nothing), never frame it.
 */
export function resolveLiveTarget(req: LiveRequest): LiveTarget | null {
  const src = allowedUrl(req.url);
  if (!src) return null;
  const openUrl = allowedUrl(req.openUrl) ?? src;
  const u = new URL(src);
  const o = new URL(openUrl);
  const tool = toolFor(src);
  const note =
    typeof req.note === "string" && req.note.trim() ? req.note.trim() : req.note ? STREAMLIT_NOTE : null;
  const camera = u.origin === CAMERA_ORIGIN ? `camera ${u.origin}` : "camera 'none'";
  return {
    title: req.title?.trim() || "App",
    src,
    openUrl,
    display: o.host + o.pathname.replace(/\/$/, ""),
    note,
    sleepy: req.note === true,
    tool,
    sandbox: tool ? SANDBOX_TOOL : SANDBOX_PAGE,
    allow: `${camera}; ${ALLOW_REST}`,
  };
}

/** The request that opens a registry tool (AK.openTool). */
export function toolRequest(t: Tool): LiveRequest {
  return { title: t.name, url: t.embed, openUrl: t.open, note: t.note };
}
