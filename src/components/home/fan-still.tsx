"use client";

import { line } from "@visx/vendor/d3-shape";

import { FAN_RUNS, RUN_YEARS } from "@/lib/montecarlo";

import { TICK_LENGTH, VH, VW, YEAR_POINTS, firstFan, tierOf } from "./fan-geometry";

/**
 * The fan's still frame: the seed's first 400 runs exactly as the canvas first paints them (yearly points, 0.1-unit
 * rounding, the same four age tiers and the same rug), so the canvas replaces it with no visible change. Shown
 * before the canvas is ready, without JavaScript, in print and (as the canvas's first picture) under reduced
 * motion.
 *
 * A client component on purpose: its markup is computed from the seed during prerender and again during
 * hydration (the numbers are identical), so the 400 paths are in the HTML once and not repeated in the page's
 * server-component payload.
 */

const YEARS_I = Array.from({ length: YEAR_POINTS }, (_, i) => i);
const TIERS = [0, 1, 2, 3] as const;

const PAIR = [0, TICK_LENGTH];

let cache: { paths: string[][]; ticks: string[][] } | null = null;
function still() {
  if (cache) return cache;
  const { units } = firstFan();
  const paths: string[][] = [[], [], [], []];
  const ticks: string[][] = [[], [], [], []];
  let r = 0;
  const run = line<number>()
    .x((i) => (i * VW) / RUN_YEARS)
    .y((i) => units[r * YEAR_POINTS + i]);
  const tick = line<number>()
    .x((x) => x)
    .y(() => units[r * YEAR_POINTS + RUN_YEARS]);
  for (r = 0; r < FAN_RUNS; r++) {
    // Run r is r runs old in a fan whose oldest is run 0. One path per run, so overlaps build up as on the canvas.
    const t = tierOf(r);
    paths[t].push(run(YEARS_I) ?? "");
    ticks[t].push(tick(PAIR) ?? "");
  }
  cache = { paths, ticks };
  return cache;
}

export function FanStill() {
  const { paths, ticks } = still();
  return (
    <div aria-hidden className="absolute inset-0 group-data-[ready]/fan:invisible print:visible!">
      <svg
        viewBox={`0 0 ${VW} ${VH}`}
        preserveAspectRatio="none"
        className="absolute inset-y-0 left-0 h-full w-[calc(100%-var(--strip))] overflow-hidden [&_path]:[vector-effect:non-scaling-stroke]"
        fill="none"
        stroke="var(--foreground)"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {TIERS.map((t) => (
          <g key={t} style={{ strokeOpacity: `var(--fan-alpha-${t + 1})` }}>
            {paths[t].map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>
        ))}
      </svg>
      {/* The rug: one 8px tick per ending, at 1.5 times its tier's alpha, in the landing strip. */}
      <svg
        viewBox={`0 0 ${TICK_LENGTH} ${VH}`}
        preserveAspectRatio="none"
        className="absolute inset-y-0 left-[calc(100%-var(--strip)+4px)] h-full w-2 overflow-visible [&_path]:[vector-effect:non-scaling-stroke]"
        fill="none"
        stroke="var(--foreground)"
        strokeLinecap="round"
      >
        {TIERS.map((t) => (
          <g key={t} style={{ strokeOpacity: `min(1, calc(var(--fan-alpha-${t + 1}) * 1.5))` }}>
            {ticks[t].map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>
        ))}
      </svg>
    </div>
  );
}
