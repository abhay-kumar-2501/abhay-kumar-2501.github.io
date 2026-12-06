/**
 * The music player's data and network policy, ported from assets/js/about-play.js (SONGS, LOOKUP, okPreview,
 * the 8 s abort timeout). Pure module: no React, safe to import anywhere.
 *
 * What goes to Apple: only the five fixed track ids below, in one lookup request, and only after the visitor
 * presses play (never on page load). No cookies (credentials: "omit"), no visitor or owner data.
 */

export type Song = {
  /** Apple Music track id. */
  id: number;
  title: string;
  /** Hard-coded 30-second preview. It can go stale; the lookup supplies a fresh one. */
  url: string;
  /** "Full song on Apple Music". */
  link: string;
};

/** The track list, in the old order (about-play.js SONGS). */
export const SONGS: readonly Song[] = (
  [
    [1793654358, "Open Hearts", "AudioPreview221/v4/b0/4a/fb/b04afba9-3f11-6048-a4ca-dd963056aba4/mzaf_16682125676512392317", "open-hearts/1793654348"],
    [1440871712, "Secrets", "AudioPreview211/v4/be/99/62/be9962ca-1738-3c2b-49fb-96f389e188c8/mzaf_4141446771080766375", "secrets/1440871397"],
    [1603171970, "Less Than Zero", "AudioPreview221/v4/c0/e2/7e/c0e27e45-d9bd-0d01-e977-68726d066fa0/mzaf_1415464860944209003", "less-than-zero/1603171516"],
    [1499386246, "Scared To Live", "AudioPreview211/v4/c0/4d/b7/c04db72a-0027-5643-e321-f39f718f9e97/mzaf_5251157666951368335", "scared-to-live/1499385848"],
    [1714909177, "Montreal", "AudioPreview221/v4/2d/d5/e4/2dd5e4e2-d444-676b-8e02-0e29797d67d6/mzaf_1900297398858856055", "montreal/1714908584"],
  ] as const
).map(([id, title, path, album]) => ({
  id,
  title,
  url: `https://audio-ssl.itunes.apple.com/itunes-assets/${path}.plus.aac.p.m4a`,
  link: `https://music.apple.com/us/album/${album}?i=${id}`,
}));

export const LOOKUP_URL = "https://itunes.apple.com/lookup?country=US&id=" + SONGS.map((s) => s.id).join(",");

/** The old lookup gave up after 8 s. */
export const LOOKUP_TIMEOUT_MS = 8000;

/** Preview hosts the CSP media-src allows: Apple's audio host, or a subdomain of mzstatic.com. */
const PREVIEW_HOST = /^audio-ssl\.itunes\.apple\.com$|\.mzstatic\.com$/;

/**
 * The old okPreview check, kept as strict (slightly stricter: a bare "mzstatic.com", credentials in the URL or an
 * explicit port are refused too). Returns the normalised URL, or null.
 */
export function okPreview(u: unknown): string | null {
  if (typeof u !== "string") return null;
  try {
    const x = new URL(u);
    if (x.protocol !== "https:" || x.username || x.password || x.port) return null;
    return PREVIEW_HOST.test(x.hostname) ? x.href : null;
  } catch {
    return null;
  }
}

/** fetch with an AbortController timeout (the old helper's equivalent). Rejects on timeout or HTTP error. */
export async function fetchWithTimeout(url: string, ms: number, init?: RequestInit): Promise<Response> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { ...init, signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Ask Apple for fresh preview URLs. Apple's answer is data: each result is used only if it names one of our
 * track ids and its previewUrl passes okPreview. Never rejects: on any failure it resolves to an empty map.
 */
export async function lookupPreviews(): Promise<Record<number, string>> {
  const fresh: Record<number, string> = {};
  try {
    const res = await fetchWithTimeout(LOOKUP_URL, LOOKUP_TIMEOUT_MS, { credentials: "omit", cache: "no-store" });
    const json: unknown = await res.json();
    const results =
      json && typeof json === "object" && Array.isArray((json as { results?: unknown }).results)
        ? ((json as { results: unknown[] }).results as unknown[])
        : [];
    const ids = new Set(SONGS.map((s) => s.id));
    for (const r of results) {
      if (!r || typeof r !== "object") continue;
      const { trackId, previewUrl } = r as { trackId?: unknown; previewUrl?: unknown };
      const url = okPreview(previewUrl);
      if (typeof trackId === "number" && ids.has(trackId) && url) fresh[trackId] = url;
    }
  } catch {
    // Timed out, offline, blocked or not JSON: fall back to the hard-coded previews.
  }
  return fresh;
}

/** 0:07 */
export function mmss(t: number): string {
  const s = Math.max(0, Math.floor(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
