import { scaleLog } from "@visx/scale";
import { Area, Line, LinePath } from "@visx/shape";

import {
  GUIDE_PERCENTILES,
  RUNS,
  RUN_MONTHS,
  blockCount,
  RUN_POINTS,
  RUN_YEARS,
  historicalGuides,
  historicalStretches,
  prefill,
  quantileOfSorted,
} from "@/lib/montecarlo";
import { cn } from "@/lib/utils";

import { BANDS, DENSITY_BINS, INDEX, VH, VW, Y_DOMAIN, bandOf, densityBin } from "./fan-geometry";

const GRID = [0.25, 4, 16];
const money = (v: number) => (v < 1 ? `$${v.toFixed(2)}` : `$${v}`);

/**
 * The fan's static chrome, server-rendered (no client JS): the reference lines of history's 1,629 real 20-year
 * stretches and the scale's marks, placed over the explorer's canvas; and the density bar's pinned counts.
 *
 * Reference lines (visx SVG over the canvas, stretched to the plot with non-scaling strokes): 5% and 95% at
 * `--border-strong` 0.55, dash 1 4; 25% and 75% the same, dash 1 2; the median 1px `--annotation`, dash 5 3. Grid: a
 * solid `--border-strong` hairline at 0.6 on $1; `--grid` hairlines on $4 and $16.
 * Marks (HTML, caption type, a paper halo): $1, $0.25, $4 and $16 at the left on their lines; Median under the right end of its dashed line; Start, 10 years and 20 years under the plot.
 */

const GUIDES = historicalGuides(INDEX);
const STRETCHES = historicalStretches(INDEX).sort();
/** History's figures, for the copy: the stretches' count, median, lowest and highest. */
export const HISTORY = {
  years: blockCount(INDEX),
  count: STRETCHES.length,
  median: quantileOfSorted(STRETCHES, 0.5),
  low: STRETCHES[0],
  high: STRETCHES[STRETCHES.length - 1],
  p5: quantileOfSorted(STRETCHES, 0.05),
  p95: quantileOfSorted(STRETCHES, 0.95),
};

/**
 * The density bar's counts for the server HTML and hydration: the fine bins and reading bands of the pinned seed's
 * 10,000 endings (the first simulation a visitor sees ends on them; in the browser the bar reads the store).
 */
export const SIM_BAR = (() => {
  const runs = prefill(INDEX, RUNS);
  const fine = new Array<number>(DENSITY_BINS).fill(0);
  const bands = new Array<number>(BANDS).fill(0);
  for (let r = 0; r < RUNS; r++) {
    const v = runs[r * RUN_POINTS + RUN_MONTHS];
    const b = densityBin(v);
    if (b >= 0) fine[b] += 1;
    bands[bandOf(v)] += 1;
  }
  return { fine, bands };
})();

const yUnits = scaleLog<number>({ domain: Y_DOMAIN, range: [VH, 0] });
const yPercent = scaleLog<number>({ domain: Y_DOMAIN, range: [100, 0] });
const top = (v: number) => `${yPercent(v).toFixed(3)}%`;
const YEARS = Array.from({ length: RUN_YEARS + 1 }, (_, i) => i);

/** A 3px halo in the page colour behind chart text. */
const HALO = "[-webkit-text-stroke:6px_var(--background)] [paint-order:stroke_fill]";

const DASH: Record<(typeof GUIDE_PERCENTILES)[number], string | undefined> = {
  0.05: "1 4",
  0.25: "1 2",
  0.5: "5 3",
  0.75: "1 2",
  0.95: "1 4",
};

export function FanGuides() {
  const stroke = { vectorEffect: "non-scaling-stroke", fill: "none", strokeWidth: 1 } as const;
  return (
    <svg
      viewBox={`0 0 ${VW} ${VH}`}
      preserveAspectRatio="none"
      aria-hidden
      className="pointer-events-none absolute inset-y-0 left-0 h-full w-[calc(100%-var(--strip))] overflow-visible"
    >
      {/* History's middle half and middle 9 in 10 as faint ink washes. */}
      {[
          [0, 4, 0.035],
          [1, 3, 0.045],
        ].map(([lo, hi, a]) => (
          <Area
            key={lo}
            data={YEARS}
            x={(y) => (y * VW) / RUN_YEARS}
            y0={(y) => yUnits(GUIDES[lo][y])}
            y1={(y) => yUnits(GUIDES[hi][y])}
            fill="var(--foreground)"
            fillOpacity={a}
          />
        ))}
      {GRID.map((v) => (
        <Line key={v} from={{ x: 0, y: yUnits(v) }} to={{ x: VW, y: yUnits(v) }} stroke="var(--grid)" {...stroke} />
      ))}
      <Line from={{ x: 0, y: yUnits(1) }} to={{ x: VW, y: yUnits(1) }} stroke="var(--border-strong)" strokeOpacity={0.6} {...stroke} />
      {GUIDE_PERCENTILES.map((p, i) => (
        <LinePath
          key={p}
          data={YEARS}
          x={(y) => (y * VW) / RUN_YEARS}
          y={(y) => Math.round(yUnits(GUIDES[i][y]) * 10) / 10}
          stroke={p === 0.5 ? "var(--annotation)" : "var(--border-strong)"}
          strokeOpacity={p === 0.5 ? 1 : 0.55}
          strokeDasharray={DASH[p]}
          strokeLinejoin="round"
          {...stroke}
        />
      ))}
    </svg>
  );
}

const MARK = cn("pointer-events-none absolute type-caption leading-none whitespace-nowrap text-subtle tabular", HALO);

export function FanMarks() {
  return (
    <div aria-hidden>
      {/* $1 at the left, sitting on its line. */}
      <span className={cn(MARK, "left-0 -translate-y-full pb-1")} style={{ top: top(1) }}>
        $1
      </span>
      {/* The grid's values at the left, where the fan has not opened yet. */}
      {GRID.map((v) => (
        <span
          key={v}
          className={cn(MARK, "left-0 -translate-y-full pb-1")}
          style={{ top: top(v) }}
        >
          {money(v)}
        </span>
      ))}
      {/* Median under the right end of the dashed line ($4 sits just above it). */}
      <span className={cn(MARK, "right-[calc(var(--strip)+8px)] pt-1")} style={{ top: top(GUIDES[2][RUN_YEARS]) }}>
        Median
      </span>
      {/* Years under the plot. */}
      <span className={cn(MARK, "top-full left-0 pt-1")}>Start</span>
      <span className={cn(MARK, "top-full left-[calc((100%-var(--strip))/2)] -translate-x-1/2 pt-1")}>10 years</span>
      <span className={cn(MARK, "top-full right-[var(--strip)] pt-1")}>20 years</span>
    </div>
  );
}
