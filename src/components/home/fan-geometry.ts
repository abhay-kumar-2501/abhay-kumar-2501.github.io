import { scaleLog } from "@visx/scale";

import data from "@/data/sp-real-return.json";
import { FAN_RUNS, RUN_POINTS, RUN_YEARS, prefill } from "@/lib/montecarlo";

/**
 * Geometry the fan's still SVG (server HTML) and its canvas (fan-view.ts) share, so the canvas's first paint is the
 * still, pixel for pixel, and the hand-over cannot be seen.
 *
 * - y is a log scale over [$0.25, $64], drawn top to bottom as a fraction 0 to 1 of the plot's height. The SVG works
 *   in a 240 x 400 box (months across, 400 units down) stretched to the plot with non-scaling strokes; the canvas
 *   multiplies the same fractions by its height in pixels.
 * - Stored runs are drawn through their yearly points (21 per run: each segment is one real calendar year of the
 *   bootstrap), rounded to 0.1 of the 400 units, in both the still and the canvas. Only the run in progress, the
 *   landing run and the explorer's highlighted run are drawn month by month.
 */

export const INDEX: readonly number[] = data.index;

export const Y_DOMAIN: [number, number] = [0.25, 64];
/** The SVG box: months across, VH units down. */
export const VW = 240;
export const VH = 400;
/** Ticks of the rug in the landing strip start this far right of the plot, in px; 8px long, 16px as a run lands. */
export const TICK_GAP = 4;
export const TICK_LENGTH = 8;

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

let first: { runs: Float32Array; units: Float64Array } | null = null;
/** The seed's first 400 runs and their yearly units, computed once per page load. */
export function firstFan() {
  if (!first) {
    const runs = prefill(INDEX, FAN_RUNS);
    first = { runs, units: yearlyUnits(runs, FAN_RUNS) };
  }
  return first;
}

/** The age tier (0 oldest to 3 newest) of a run that is `age` runs old in a fan of 400 (age 0 is the oldest). */
export const tierOf = (age: number) => Math.min(3, Math.floor((age * 4) / FAN_RUNS));
