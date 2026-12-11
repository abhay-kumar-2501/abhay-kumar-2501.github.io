/**
 * The Home hero's knot: the data under the drawing (no drawing here).
 *
 * - Left, the past: every 20-year stretch of U.S. real total return (one per monthly start in the Shiller index,
 *   1,629 of them, as `historicalStretches` in montecarlo.ts), sampled every 12 months and rescaled to end at today:
 *   21 natural-log values from ln(I[s] / I[s + 240]) to 0.
 * - Right, the future: simulated next 20 years from the fan's block bootstrap (montecarlo.ts, `nextYears`, 10,000
 *   runs, `DEFAULT_SEED` first), as 21 log values from 0. Both sides share one log scale.
 * - What is drawn: `n` lines per side at evenly spaced quantiles (3rd to 97th) of the value at the far end (the start
 *   of a past stretch, the ending of a future), and the 10th, 25th, 75th and 90th percentile at every year across
 *   all stretches or all runs (the bands).
 * - The highlight: the past stretch that starts lowest (the largest rise into today) joined to the drawn future whose
 *   ending is nearest the 90th percentile of all endings.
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
/** The highlight's future is the drawn one nearest this percentile of all endings. */
export const KNOT_HIGHLIGHT_Q = 0.9;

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

/** `n` paths at evenly spaced quantiles (KNOT_LO to KNOT_HI) of `key`, lowest first. */
export function pickEven(paths: readonly KnotPath[], key: (p: KnotPath) => number, n: number): KnotPath[] {
  const sorted = paths.slice().sort((a, b) => key(a) - key(b));
  return Array.from({ length: n }, (_, i) => sorted[Math.round((KNOT_LO + ((KNOT_HI - KNOT_LO) * i) / (n - 1)) * (sorted.length - 1))]);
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
 * The highlight: the stretch that starts lowest (the first, if two tie) and the drawn future whose ending is nearest
 * the KNOT_HIGHLIGHT_Q percentile of all `futures`' endings. `target` is that percentile (a log value).
 */
export function highlight(past: readonly KnotPath[], drawn: readonly KnotPath[], futures: readonly KnotPath[]) {
  let low = past[0];
  for (const p of past) if (p[0] < low[0]) low = p;
  const target = quantile(Float64Array.from(futures, futureKey).sort(), KNOT_HIGHLIGHT_Q);
  let near = drawn[0];
  for (const f of drawn) if (Math.abs(futureKey(f) - target) < Math.abs(futureKey(near) - target)) near = f;
  return { past: low, future: near, target };
}
