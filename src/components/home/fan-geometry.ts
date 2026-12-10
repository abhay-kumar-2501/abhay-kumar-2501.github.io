import { scaleLog } from "@visx/scale";

import data from "@/data/sp-real-return.json";
import { FAN_RUNS, POOL_START, RUN_POINTS, RUN_YEARS, prefillPool } from "@/lib/montecarlo";

/**
 * Geometry the fan's still SVG (server HTML) and its canvas (fan-view.ts) share, so the canvas's first paint is the
 * still, pixel for pixel, and the hand-over cannot be seen.
 *
 * - y is a log scale over [$0.125, $32] ($1 about three eighths up, so the fan fills the height), drawn top to bottom as a fraction 0 to 1 of the plot's height. The SVG works
 *   in a 240 x 400 box (months across, 400 units down) stretched to the plot with non-scaling strokes; the canvas
 *   multiplies the same fractions by its height in pixels.
 * - Stored runs are drawn through their yearly points (21 per run: each segment is one real calendar year of the
 *   bootstrap), rounded to 0.1 of the 400 units, in both the still and the canvas. Only the run in progress, the
 *   landing run and the explorer's highlighted run are drawn month by month.
 */

export const INDEX: readonly number[] = data.index;

export const Y_DOMAIN: [number, number] = [1 / 8, 32];
/** The SVG box: months across, VH units down. */
export const VW = 240;
export const VH = 400;

const yUnits = scaleLog<number>({ domain: Y_DOMAIN, range: [VH, 0] });
/** A value as 0.1-unit-rounded SVG units (0 at the top, VH at the bottom). */
const yUnit = (v: number) => Math.round(yUnits(v) * 10) / 10;

/** Yearly points of the first FAN_RUNS runs (the still and the canvas's first picture), in SVG units. */
export const YEAR_POINTS = RUN_YEARS + 1;

/** SVG-unit y of every stored run at every year, run after run (FAN_RUNS * 21). */
export function yearlyUnits(runs: Float32Array, n: number, out: Float64Array = new Float64Array(n * YEAR_POINTS)): Float64Array {
  for (let r = 0; r < n; r++) for (let y = 0; y < YEAR_POINTS; y++) out[r * YEAR_POINTS + y] = yUnit(runs[r * RUN_POINTS + 12 * y]);
  return out;
}

type First = ReturnType<typeof prefillPool> & { units: Float64Array };
let first: First | null = null;
/**
 * The seed's first POOL_START runs: every ending (the density bar counts them) and the last FAN_RUNS in full with
 * their yearly units (the still and the canvas's first picture). Computed once per page load (about 5ms).
 */
export function firstFan(): First {
  if (!first) {
    const pool = prefillPool(INDEX, POOL_START, FAN_RUNS);
    first = { ...pool, units: yearlyUnits(pool.runs, FAN_RUNS) };
  }
  return first;
}

/** The age tier (0 oldest to 3 newest) of a run that is `age` runs old (age 0 is the oldest). */
export const tierOf = (age: number) => Math.min(3, Math.floor((age * 4) / FAN_RUNS));

/** Alpha weight of a run by the rank (0 to 1) of its ending: 1 in the middle of the spread, 0.3 at the edges. */
export const rankWeight = (q: number) => 0.3 + 0.7 * (1 - (2 * Math.abs(q - 0.5)) ** 2);

/** Ranks (0 to 1) of `n` endings in `units` (stride `stride`, ending at `offset`); larger units = lower value. */
export function endingRanks(units: ArrayLike<number>, n: number, stride: number, offset: number): Float32Array {
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => units[b * stride + offset] - units[a * stride + offset]);
  const out = new Float32Array(n);
  order.forEach((r, k) => (out[r] = k / (n - 1)));
  return out;
}

/**
 * The lines' finish, shared by the still and the canvas.
 * - Width by age tier: older runs are finer (0.6px to 1px), so the newest read on top without being darker.
 * - Tone by how far a run's ending sits from the middle of the spread, in four bands: the middle in ink, the tails
 *   mixed toward --series-2 (a muted blue) by up to 45% in CIELAB, so the outline of the fan reads as a soft edge.
 */
export const TIER_WIDTHS = [0.6, 0.75, 0.9, 1] as const;
export const TONE_MIX = [0, 0.15, 0.3, 0.45] as const;
export const toneBand = (q: number) => Math.min(3, Math.floor(Math.abs(q - 0.5) * 2 * 4));
