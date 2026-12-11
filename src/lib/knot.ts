/**
 * The Home hero's knot: the data under the drawing (no drawing here).
 *
 * - Left, the past: every 20-year stretch of U.S. real total return (one per monthly start in the Shiller index,
 *   1,629 of them, as `historicalStretches` in montecarlo.ts), sampled every 12 months and rescaled to end at today:
 *   21 natural-log values from ln(I[s] / I[s + 240]) to 0.
 * - Right, the future: simulated next 20 years from the fan's block bootstrap (montecarlo.ts, `nextYears`, 10,000
 *   runs, `DEFAULT_SEED` first), as 21 log values from 0. Both sides share one log scale.
 * - What is drawn: `n` lines per side by stratified random sampling of the value at the far end (the start of a past
 *   stretch, the ending of a future): the 3rd to 97th percentile range is cut into `n` equal slices and one path is
 *   picked from each, jittered at random around the slice's centre, so every visit draws different lines with the same shape. Under them the 10th, 25th,
 *   75th and 90th percentile at every year across all stretches or all runs (the bands).
 * - The highlight: one past picked at random from the tenth of stretches that climbed the most into today (those that
 *   start lowest), joined to one of the drawn futures whose ending lies between the 85th and 95th percentile of all
 *   endings, picked at random.
 * - Randomness: `knotRandom(seed)`, a small seeded generator, so a seed gives the same picks (the page seeds it from
 *   crypto.getRandomValues on every load and every "Draw again"; the check script uses fixed seeds).
 *
 * No imports, no React: Node imports this file directly (type stripping) in scripts/check-montecarlo.mjs.
 */

/** Years on each side of today. */
export const KNOT_YEARS = 20;
/** The drawn lines sit at evenly spaced quantiles from LO to HI. */
export const KNOT_LO = 0.03;
export const KNOT_HI = 0.97;
/** The bands: the 10th to 90th and the 25th to 75th percentile, in this order (outer low, inner low, inner high, outer high). */
export const KNOT_BAND_QUANTILES = [0.1, 0.25, 0.75, 0.9] as const;
/** The highlight's past comes from this top share of stretches by climb. */
export const KNOT_TOP_PAST = 0.1;
/** The highlight's future is a drawn one ending between these percentiles of all endings. */
export const KNOT_FUTURE_RANGE = [0.85, 0.95] as const;

/**
 * Lines drawn a side for a box `width` CSS px wide: 30 below 640px (phones); from 640px one per 26px of width, in
 * steps of 4, from 44 up to 72, so a wide screen is as rich as a laptop without turning into a gray mass.
 */
export function knotLineCount(width: number): number {
  if (width < 640) return 30;
  return Math.min(72, Math.max(44, 4 * Math.round(width / 104)));
}
/** Every count knotLineCount can give (the check script tests each). */
export const KNOT_LINE_COUNTS = [30, 44, 48, 52, 56, 60, 64, 68, 72] as const;

/** A path: 21 yearly log values, year 0 to year 20 (for the past, 20 years ago to today). */
export type KnotPath = Float64Array;

/** Every 20-year stretch of `index`, one per monthly start, rescaled to end at 0. */
export function pastStretches(index: readonly number[]): KnotPath[] {
  const months = 12 * KNOT_YEARS;
  const out: KnotPath[] = [];
  for (let s = 0; s + months < index.length; s++) {
    const end = index[s + months];
    out.push(Float64Array.from({ length: KNOT_YEARS + 1 }, (_, t) => Math.log(index[s + 12 * t] / end)));
  }
  return out;
}

/** Futures from `yearly` (run r's value at the end of years 1 to 20 at r * 20, as `nextYears` writes), from 0. */
export function futurePaths(yearly: ArrayLike<number>, runs: number): KnotPath[] {
  return Array.from({ length: runs }, (_, r) => {
    const p = new Float64Array(KNOT_YEARS + 1);
    for (let y = 1; y <= KNOT_YEARS; y++) p[y] = Math.log(yearly[r * KNOT_YEARS + y - 1]);
    return p;
  });
}

/** The far end of a path: where a past stretch starts, where a future ends. */
export const pastKey = (p: KnotPath) => p[0];
export const futureKey = (p: KnotPath) => p[KNOT_YEARS];

/** A seeded generator of numbers in [0, 1) (mulberry32): the same seed, the same picks. */
export function knotRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random index in [lo, hi) (at least lo). */
const between = (rand: () => number, lo: number, hi: number) => Math.min(hi - 1, lo + Math.floor(rand() * Math.max(1, hi - lo)));

/** How far a pick may move from its slice's centre, as a share of the slice (either way). */
const JITTER = 0.3;

/**
 * `n` paths by stratified sampling of `key`, lowest first: the KNOT_LO to KNOT_HI quantile range of the sorted paths
 * cut into `n` equal slices, and from each the path at a random point within JITTER of a slice either side of its
 * centre, so neighbouring lines never stack and every seed draws a different set.
 */
export function pickStratified(paths: readonly KnotPath[], key: (p: KnotPath) => number, n: number, rand: () => number): KnotPath[] {
  const sorted = paths.slice().sort((a, b) => key(a) - key(b));
  const last = sorted.length - 1;
  const slice = (KNOT_HI - KNOT_LO) / n;
  return Array.from({ length: n }, (_, i) => {
    const q = KNOT_LO + slice * (i + 0.5 + JITTER * (2 * rand() - 1));
    return sorted[Math.min(last, Math.max(0, Math.round(q * last)))];
  });
}

/** Linear interpolation between order statistics (R7, as montecarlo.ts's quantileOfSorted). */
function quantile(sorted: ArrayLike<number>, p: number) {
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  return lo + 1 < sorted.length ? sorted[lo] + (sorted[lo + 1] - sorted[lo]) * (i - lo) : sorted[lo];
}

/** The KNOT_BAND_QUANTILES of all `paths` at every year: four rows of 21 values. */
export function bands(paths: readonly KnotPath[]): KnotPath[] {
  const out = KNOT_BAND_QUANTILES.map(() => new Float64Array(KNOT_YEARS + 1));
  const col = new Float64Array(paths.length);
  for (let y = 0; y <= KNOT_YEARS; y++) {
    for (let r = 0; r < paths.length; r++) col[r] = paths[r][y];
    col.sort();
    KNOT_BAND_QUANTILES.forEach((q, j) => (out[j][y] = quantile(col, q)));
  }
  return out;
}

/**
 * The highlight: a past picked at random from the KNOT_TOP_PAST of `past` that start lowest (climbed the most), and a
 * future picked at random from the `drawn` ones ending within KNOT_FUTURE_RANGE of all `futures`' endings (`range`, as
 * log values); if none is drawn there (never with 30 or more lines), the drawn one nearest the middle of the range.
 */
export function highlight(past: readonly KnotPath[], drawn: readonly KnotPath[], futures: readonly KnotPath[], rand: () => number) {
  const top = past.slice().sort((a, b) => pastKey(a) - pastKey(b));
  const hiPast = top[between(rand, 0, Math.max(1, Math.round(KNOT_TOP_PAST * top.length)))];
  const ends = Float64Array.from(futures, futureKey).sort();
  const range = KNOT_FUTURE_RANGE.map((q) => quantile(ends, q)) as [number, number];
  const inRange = drawn.filter((f) => futureKey(f) >= range[0] && futureKey(f) <= range[1]);
  const mid = (range[0] + range[1]) / 2;
  const hiFuture = inRange.length
    ? inRange[between(rand, 0, inRange.length)]
    : drawn.reduce((a, f) => (Math.abs(futureKey(f) - mid) < Math.abs(futureKey(a) - mid) ? f : a));
  return { past: hiPast, future: hiFuture, range };
}

/**
 * The strings: the drawn pasts and futures (both lowest first, as `pickStratified` gives them) joined at today, the
 * past of rank i to the future of rank n - 1 - i, so the pasts that climbed the most run on into the lowest futures
 * and the strings cross at today.
 */
export function knotStrings<T>(drawnPast: readonly T[], drawnFuture: readonly T[]): [T, T][] {
  const n = drawnPast.length;
  return drawnPast.map((p, i) => [p, drawnFuture[n - 1 - i]]);
}

/** How far rank i of n sits from the middle: 0 at the median, 1 at the extremes. */
export const knotDist = (i: number, n: number) => (n > 1 ? Math.abs((2 * i) / (n - 1) - 1) : 0);

/** The build's timing in seconds: phones (below 640px, 30 strings) and wider screens. */
const KNOT_BUILD = {
  desktop: { first: 0.5, last: 2.9, draw: 1.0, goldGap: 0.1, gold: 1.2 },
  phone: { first: 0.4, last: 2.1, draw: 0.8, goldGap: 0.1, gold: 1.0 },
} as const;
/** The light's first pass starts this long after the gold string is drawn. */
export const KNOT_LIGHT_DELAY = 0.7;

/**
 * The build of `n` strings: the median string first, then alternating outward (below, above), the extremes last;
 * starts spread evenly from `first` to `last`, each string drawn whole over `draw`; then the gold string, from
 * `goldGap` after the last ink string lands, over `gold`. `start[i]` is the start of the string of rank i; `end` is
 * the end of the build (the gold string drawn).
 */
export function knotSchedule(n: number, phone: boolean) {
  const s = phone ? KNOT_BUILD.phone : KNOT_BUILD.desktop;
  const mid = (n - 1) / 2;
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b);
  const start = new Array<number>(n);
  order.forEach((i, k) => (start[i] = s.first + (n > 1 ? (k / (n - 1)) * (s.last - s.first) : 0)));
  const inkEnd = s.last + s.draw;
  const gold0 = inkEnd + s.goldGap;
  const end = gold0 + s.gold;
  return { order, start, draw: s.draw, inkEnd, gold0, gold1: end, end, lightAt: end + KNOT_LIGHT_DELAY };
}
