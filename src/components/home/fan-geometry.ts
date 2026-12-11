import { scaleLog } from "@visx/scale";

import data from "@/data/sp-real-return.json";
import { FAN_RUNS, RUN_POINTS, RUN_YEARS, prefill } from "@/lib/montecarlo";

/**
 * Geometry the fan's still SVG (server HTML) and its canvas (fan-view.ts) share, so the canvas's first paint is the
 * still, pixel for pixel, and the hand-over cannot be seen.
 *
 * - y is a log scale over [$0.0625, $32] ($1 four ninths up, room under it for the hero's history line, whose 2009 low
 *   is about $0.11), drawn top to bottom as a fraction 0 to 1 of the plot's height. The SVG works
 *   in a 240 x 400 box (months across, 400 units down) stretched to the plot with non-scaling strokes; the canvas
 *   multiplies the same fractions by its height in pixels.
 * - Settled runs are drawn through their yearly points (21 per run: each segment is one real calendar year of the
 *   bootstrap), rounded to 0.1 of the 400 units, in both the still and the canvas. Pens, drying lines and the
 *   explorer's highlighted run are drawn month by month.
 */

export const INDEX: readonly number[] = data.index;

export const Y_DOMAIN: [number, number] = [1 / 16, 32];
/** The SVG box: months across, VH units down. */
export const VW = 240;
export const VH = 400;

const yUnits = scaleLog<number>({ domain: Y_DOMAIN, range: [VH, 0] });
/** A value as 0.1-unit-rounded SVG units (0 at the top, VH at the bottom). */
const yUnit = (v: number) => Math.round(yUnits(v) * 10) / 10;

/** Yearly points per run (years 0 to 20). */
export const YEAR_POINTS = RUN_YEARS + 1;

/** SVG-unit y of `n` packed monthly runs at every year, run after run (n * 21). */
export function yearlyUnits(runs: Float32Array, n: number, out: Float64Array = new Float64Array(n * YEAR_POINTS)): Float64Array {
  for (let r = 0; r < n; r++) for (let y = 0; y < YEAR_POINTS; y++) out[r * YEAR_POINTS + y] = yUnit(runs[r * RUN_POINTS + 12 * y]);
  return out;
}

type Pinned = { runs: Float32Array; units: Float64Array };
let pinned: Pinned | null = null;
/**
 * The pinned seed's drawn runs (the first FAN_RUNS, in full, with their yearly units): the still frame, which is the
 * first simulation's finished picture. Computed once per page load (about 1ms).
 */
export function pinnedDrawn(): Pinned {
  if (!pinned) {
    const runs = prefill(INDEX, FAN_RUNS);
    pinned = { runs, units: yearlyUnits(runs, FAN_RUNS) };
  }
  return pinned;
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

/**
 * The density field and the density bar: 48 equal log bins over Y_DOMAIN (bin 0 at the bottom). The field keeps one
 * column per second year (years 2, 4, ... 20; the last is the bar's), each bin's ink at DENSITY_MAX times its share
 * over DENSITY_REF, the share of the densest bin after 20 years in the pinned seed's 10,000 runs (718 runs; pinned
 * in scripts/check-montecarlo.mjs), so nothing is rescaled to the current maximum and nothing shrinks as runs land.
 */
export const DENSITY_BINS = 48;
export const FIELD_COLUMNS = RUN_YEARS / 2;
export const DENSITY_MAX = 0.11;
export const DENSITY_REF = 0.0718;
const [LOG0, LOG1] = Y_DOMAIN.map(Math.log);
/** The fine bin of a value, or -1 outside the domain. */
export function densityBin(v: number): number {
  const f = Math.floor(((Math.log(v) - LOG0) / (LOG1 - LOG0)) * DENSITY_BINS);
  return f >= 0 && f < DENSITY_BINS ? f : -1;
}

/** The density bar's 14 reading bands, with plain dollar edges ($0.25 to $24; the first and last are open). */
export const BAND_EDGES = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24] as const;
export const BANDS = BAND_EDGES.length + 1;
/** The band of an ending: band i holds [edge i - 1, edge i). */
export function bandOf(v: number): number {
  let i = 0;
  while (i < BAND_EDGES.length && v >= BAND_EDGES[i]) i++;
  return i;
}
