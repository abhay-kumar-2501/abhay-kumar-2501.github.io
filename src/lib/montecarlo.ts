/**
 * The Home fan's model: $1 in U.S. stocks for 20 years, built from real years of history (a block bootstrap).
 *
 * Data: Robert Shiller's monthly real total return index of the S&P Composite (price plus reinvested dividends,
 * after inflation), Jan 1871 onward, first month = 1 (`src/data/sp-real-return.json`).
 * - A block is one complete calendar year: the 12 monthly returns from January of year k to January of year k + 1,
 *   in month order. There are 155 of them (1871 to 2025).
 * - A run is 20 blocks drawn uniformly with replacement and chained: S[0] = 1 and, inside block j (year k),
 *   S[12j + m] = S[12j] * I[12k + m] / I[12k]. Every month of every run is a month that happened.
 * - Random numbers: one seeded pure-rand xoroshiro128+ stream, `uniformInt` over the block indices; runs are taken
 *   from the stream in order (run 0, run 1, ...), so a run's path depends only on its index.
 * - History for comparison: every monthly start with 240 months after it (1,629 real 20-year stretches).
 * scripts/check-montecarlo.mjs pins seeded values and checks the blocks and the spread (postbuild fails on a miss).
 *
 * No path aliases, no React, no JSON import: Node imports this file directly (type stripping) in the postbuild
 * check, and callers pass the index in.
 */
import { xoroshiro128plus } from "pure-rand/generator/xoroshiro128plus";
import { uniformInt } from "pure-rand/distribution/uniformInt";

export const RUN_YEARS = 20;
export const RUN_MONTHS = 240;
/** Points per run, month 0 to month 240. */
export const RUN_POINTS = RUN_MONTHS + 1;
/** How many finished runs the fan draws (the latest ones). */
export const FAN_RUNS = 600;
/** How many runs are done before the page shows anything: the last FAN_RUNS are drawn, all of them are counted. */
export const POOL_START = 10_000;
const SEED = 18710101;

/** The number of complete January-to-January years in the index (a block needs month 12k + 12). */
export function blockCount(index: readonly number[]): number {
  return Math.floor((index.length - 1) / 12);
}

/** Runs in order from one seeded stream. `next(out)` fills and returns the next run (241 values). */
export function createRunSource(index: readonly number[], seed: number = SEED) {
  const g = xoroshiro128plus(seed);
  const last = blockCount(index) - 1;
  let count = 0;
  return {
    /** Index the next run will have. */
    get count() {
      return count;
    },
    /**
     * Fills `out` with the next run. `blocks`, when given (20 slots), receives the year index of each block, so a
     * caller can check every block against history.
     */
    next(out: Float32Array = new Float32Array(RUN_POINTS), blocks?: Int32Array): Float32Array {
      count += 1;
      let base = 1;
      out[0] = 1;
      for (let j = 0; j < RUN_YEARS; j++) {
        const k = uniformInt(g, 0, last);
        if (blocks) blocks[j] = k;
        const i0 = 12 * k;
        const start = index[i0];
        for (let m = 1; m <= 12; m++) out[12 * j + m] = (base * index[i0 + m]) / start;
        base = (base * index[i0 + 12]) / start;
      }
      return out;
    },
    /** Draws the next run like `next` (the same random numbers) but returns only where it ends. */
    nextEnding(): number {
      count += 1;
      let base = 1;
      for (let j = 0; j < RUN_YEARS; j++) {
        const i0 = 12 * uniformInt(g, 0, last);
        base = (base * index[i0 + 12]) / index[i0];
      }
      return Math.fround(base);
    },
  };
}

/**
 * The first `total` runs of the seed: where each ends (all of them) and the full paths of the last `kept`, plus the
 * source, ready to make run `total`.
 */
export function prefillPool(index: readonly number[], total: number, kept: number, seed: number = SEED) {
  const source = createRunSource(index, seed);
  const endings = new Float64Array(total);
  const runs = new Float32Array(kept * RUN_POINTS);
  for (let r = 0; r < total - kept; r++) endings[r] = source.nextEnding();
  for (let r = 0; r < kept; r++) {
    const run = source.next(runs.subarray(r * RUN_POINTS, (r + 1) * RUN_POINTS));
    endings[total - kept + r] = run[RUN_MONTHS];
  }
  return { endings, runs, source };
}

/** The first `n` runs of the seed, packed run after run (n * 241 values). */
export function prefill(index: readonly number[], n: number, seed: number = SEED): Float32Array {
  const source = createRunSource(index, seed);
  const all = new Float32Array(n * RUN_POINTS);
  for (let r = 0; r < n; r++) source.next(all.subarray(r * RUN_POINTS, (r + 1) * RUN_POINTS));
  return all;
}

/** What $1 became over every real stretch of `months` months (every monthly start with that many months after it). */
export function historicalStretches(index: readonly number[], months: number = RUN_MONTHS): Float64Array {
  const n = index.length - months;
  const out = new Float64Array(Math.max(0, n));
  for (let s = 0; s < n; s++) out[s] = index[s + months] / index[s];
  return out;
}

/** Linear interpolation between order statistics of a sorted sample (R7, as d3's quantileSorted). */
export function quantileOfSorted(sorted: ArrayLike<number>, p: number): number {
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  return lo + 1 < sorted.length ? sorted[lo] + (sorted[lo + 1] - sorted[lo]) * (i - lo) : sorted[lo];
}

/**
 * The 5th, 25th, 50th, 75th and 95th percentiles of the real stretches at every whole year (0 to 20), over the
 * same 1,629 starts for every year, so the lines describe one set of stretches.
 */
export const GUIDE_PERCENTILES = [0.05, 0.25, 0.5, 0.75, 0.95] as const;
export function historicalGuides(index: readonly number[]): number[][] {
  const starts = index.length - RUN_MONTHS;
  return GUIDE_PERCENTILES.map((p) =>
    Array.from({ length: RUN_YEARS + 1 }, (_, y) => {
      const m = 12 * y;
      const v = Float64Array.from({ length: starts }, (_, s) => index[s + m] / index[s]).sort();
      return quantileOfSorted(v, p);
    }),
  );
}
