import { scaleLog } from "@visx/scale";
import { Area, Line, LinePath } from "@visx/shape";

import {
  GUIDE_PERCENTILES,
  RUNS,
  blockCount,
  RUN_POINTS,
  RUN_YEARS,
  historicalGuides,
  historicalStretches,
  prefill,
  quantileOfSorted,
} from "@/lib/montecarlo";
import { cn } from "@/lib/utils";

import { BANDS, INDEX, VH, VW, Y_DOMAIN, bandOf, densityBin } from "./fan-geometry";

const GRID = [0.25, 4, 16];
const money = (v: number) => (v < 1 ? `$${v.toFixed(2)}` : `$${v}`);

/**
 * The fan's static chrome, server-rendered (no client JS): the reference lines of history's 1,629 real 20-year
 * stretches and the scale's marks. Shared by the hero and the explorer, both of which place it over their canvas.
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
 * The pinned seed's finished simulation (its 10,000 runs, the first a visitor sees run): per year, the 10th, 50th
 * and 90th percentiles, every second year a 48-bin log histogram for the still's density field, and the density
 * bar's counts. The server's source for every simulated figure in the HTML (the still, the end labels, the
 * description); in the browser every figure comes from the run itself (fan-store.ts), and the first run's equal these.
 */
const SIM_P = [0.1, 0.5, 0.9] as const;
const DENSITY_BINS = 48;
const DENSITY_YEARS = Array.from({ length: RUN_YEARS / 2 }, (_, i) => 2 * (i + 1));
const SIM_RAW = (() => {
  const runs = prefill(INDEX, RUNS);
  const [d0, d1] = Y_DOMAIN.map(Math.log);
  const lines = SIM_P.map(() => new Array<number>(RUN_YEARS + 1).fill(1));
  const density: number[][] = [];
  for (let y = 1; y <= RUN_YEARS; y++) {
    const col = Float64Array.from({ length: RUNS }, (_, r) => runs[r * RUN_POINTS + 12 * y]).sort();
    SIM_P.forEach((p, i) => (lines[i][y] = quantileOfSorted(col, p)));
    if (y % 2 === 0) {
      const bins = new Array<number>(DENSITY_BINS).fill(0);
      for (const v of col) {
        const f = Math.floor(((Math.log(v) - d0) / (d1 - d0)) * DENSITY_BINS);
        if (f >= 0 && f < DENSITY_BINS) bins[f] += 1;
      }
      density.push(bins.map((n) => n / RUNS));
    }
  }
  const fine = new Array<number>(DENSITY_BINS).fill(0);
  const bands = new Array<number>(BANDS).fill(0);
  for (let r = 0; r < RUNS; r++) {
    const v = runs[r * RUN_POINTS + 12 * RUN_YEARS];
    const b = densityBin(v);
    if (b >= 0) fine[b] += 1;
    bands[bandOf(v)] += 1;
  }
  return { lines, density, bar: { fine, bands } };
})();
export const SIM = {
  runs: RUNS,
  p10: SIM_RAW.lines[0][RUN_YEARS],
  median: SIM_RAW.lines[1][RUN_YEARS],
  p90: SIM_RAW.lines[2][RUN_YEARS],
};
/** The density bar's counts for the server HTML (fine bins and reading bands of the 10,000 endings). */
export const SIM_BAR = SIM_RAW.bar;

const yUnits = scaleLog<number>({ domain: Y_DOMAIN, range: [VH, 0] });
const yPercent = scaleLog<number>({ domain: Y_DOMAIN, range: [100, 0] });
const top = (v: number) => `${yPercent(v).toFixed(3)}%`;
const YEARS = Array.from({ length: RUN_YEARS + 1 }, (_, i) => i);

/** Top of a value, as a percentage of the plot's height (for HTML marks). */
export const topOf = top;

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

const STROKE = { vectorEffect: "non-scaling-stroke", fill: "none" } as const;

/**
 * The hero's chrome over the canvas: the $1 baseline (a faint `--border-strong` hairline, where every run starts and
 * history ends). Nothing else: the median is drawn by the run (fan-view.ts) and, in the still, by FanMedianStill.
 */
export function FanSimLines() {
  return (
    <svg
      viewBox={`0 0 ${VW} ${VH}`}
      preserveAspectRatio="none"
      aria-hidden
      className="pointer-events-none absolute inset-y-0 left-0 h-full w-[calc(100%-var(--strip))] overflow-visible"
    >
      <Line from={{ x: 0, y: yUnits(1) }} to={{ x: VW, y: yUnits(1) }} stroke="var(--border-strong)" strokeOpacity={0.35} strokeWidth={1} {...STROKE} />
    </svg>
  );
}

/** The still's median of the pinned 10,000 runs (1.75px ink), as the canvas draws it at rest. */
export function FanMedianStill() {
  return (
    <svg
      viewBox={`0 0 ${VW} ${VH}`}
      preserveAspectRatio="none"
      aria-hidden
      className="pointer-events-none absolute inset-y-0 left-0 h-full w-[calc(100%-var(--strip))] overflow-visible"
    >
      <LinePath
        data={YEARS}
        x={(y) => (y * VW) / RUN_YEARS}
        y={(y) => Math.round(yUnits(SIM_RAW.lines[1][y]) * 10) / 10}
        stroke="var(--foreground)"
        strokeWidth={1.75}
        strokeLinejoin="round"
        strokeLinecap="round"
        {...STROKE}
      />
    </svg>
  );
}

/** The underlay's darkest ink, and the share that reaches it: the densest bin after 20 years (as the density bar). */
const densityStops = (bins: readonly number[]) => {
  const o = bins.map((share) => Math.round(Math.min(1, share / DENSITY_REF) * DENSITY_MAX * 1000) / 1000).reverse();
  const first = Math.max(0, o.findIndex((v) => v > 0) - 1);
  const last = Math.min(o.length - 1, o.length - o.slice().reverse().findIndex((v) => v > 0));
  // Top to bottom, with a zero stop just outside each end so nothing pads past the field.
  return o.slice(first, last + 1).map((v, i) => ({ offset: ((first + i + 0.5) / DENSITY_BINS).toFixed(4), o: v }));
};
const DENSITY_MAX = 0.11;
const DENSITY_REF = Math.max(...SIM_RAW.density.at(-1)!);

/**
 * The still's faint density field under the runs: where the pinned seed's 10,000 runs sit, every second year, as
 * vertical ink gradients over the same 48 log bins as the density bar (whose picture at rest is this grid's last
 * column, the share ending at each level), blurred into one soft field and faded in from $1 like the runs. Static
 * server SVG, shown only as part of the still; the canvas paints the live field (fan-view.ts).
 */
export function FanDensity() {
  const w = (2 * VW) / RUN_YEARS;
  return (
    <svg viewBox={`0 0 ${VW} ${VH}`} preserveAspectRatio="none" aria-hidden className="absolute inset-y-0 left-0 h-full w-[calc(100%-var(--strip))]">
      <defs>
        <filter id="fan-density-blur" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="14 8" />
        </filter>
        <linearGradient id="fan-density-fade" gradientUnits="userSpaceOnUse" x1={0} x2={VW * 0.35} y1={0} y2={0}>
          <stop offset={0} stopColor="#fff" stopOpacity={0} />
          <stop offset={1} stopColor="#fff" />
        </linearGradient>
        <mask id="fan-density-mask" maskUnits="userSpaceOnUse" x={0} y={0} width={VW} height={VH}>
          <rect width={VW} height={VH} fill="url(#fan-density-fade)" />
        </mask>
        {SIM_RAW.density.map((bins, c) => (
          <linearGradient key={c} id={`fan-density-${c}`} x1={0} x2={0} y1={0} y2={1}>
            {densityStops(bins).map(({ offset, o }) => (
              <stop key={offset} offset={offset} stopColor="var(--foreground)" stopOpacity={o} />
            ))}
          </linearGradient>
        ))}
      </defs>
      <g mask="url(#fan-density-mask)">
        <g filter="url(#fan-density-blur)">
          {DENSITY_YEARS.map((y, c) => (
            <rect key={y} x={(y - 1) * (VW / RUN_YEARS)} width={w} y={0} height={VH} fill={`url(#fan-density-${c})`} />
          ))}
        </g>
      </g>
    </svg>
  );
}
