import { scaleLog } from "@visx/scale";

import data from "@/data/sp-real-return.json";
import { FAN_RUNS, POOL_START, RUN_POINTS, RUN_YEARS, prefillPool } from "@/lib/montecarlo";

/**
 * Geometry the fan's still SVG (server HTML) and its canvas (fan-view.ts) share, so the canvas's first paint is the
 * still, pixel for pixel, and the hand-over cannot be seen.
 *
 * - y is a log scale over [$0.0625, $32] ($1 four ninths up, room under it for the hero's history line, whose 2009 low
 *   is about $0.11), drawn top to bottom as a fraction 0 to 1 of the plot's height. The SVG works
 *   in a 240 x 400 box (months across, 400 units down) stretched to the plot with non-scaling strokes; the canvas
 *   multiplies the same fractions by its height in pixels.
 * - Stored runs are drawn through their yearly points (21 per run: each segment is one real calendar year of the
 *   bootstrap), rounded to 0.1 of the 400 units, in both the still and the canvas. Only the run in progress, the
 *   landing run and the explorer's highlighted run are drawn month by month.
 */

export const INDEX: readonly number[] = data.index;

export const Y_DOMAIN: [number, number] = [1 / 16, 32];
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

/** Ranks (0 to 1) of `n` endings in `units` (stride `stride`, ending at `offset`); larger units = lower value. */
export function endingRanks(units: ArrayLike<number>, n: number, stride: number, offset: number): Float32Array {
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => units[b * stride + offset] - units[a * stride + offset]);
  const out = new Float32Array(n);
  order.forEach((r, k) => (out[r] = k / (n - 1)));
  return out;
}

/**
 * The lines' finish, shared by the still and the canvas: one ink, one width (0.9px, round joins), no tints. Runs are
 * grouped in BUCKETS equal bands by the rank of their ending and drawn bucket by bucket (one style change per
 * bucket, one stroke per run, so overlaps pool like ink), each bucket at `--fan-alpha` times its weight: 1 in the
 * middle of the spread, falling to 0.45 in the outermost buckets (a single-hue ramp, as a central bank's fan chart).
 * Then every path fades in from $1: alpha FADE_FLOOR at the start rising to 1 at FADE_TO of the plot's width (a
 * destination-in gradient on the canvas, a mask in the still), so the knot where all runs meet stays clean.
 */
export const FAN_WIDTH = 0.9;
export const BUCKETS = 6;
export const bucketOf = (q: number) => Math.min(BUCKETS - 1, Math.floor(q * BUCKETS));
export const bucketWeight = (b: number) => 1 - 0.55 * (Math.abs(b + 0.5 - BUCKETS / 2) / (BUCKETS / 2 - 0.5)) ** 1.5;
export const FADE_FLOOR = 0.15;
export const FADE_TO = 0.2;
