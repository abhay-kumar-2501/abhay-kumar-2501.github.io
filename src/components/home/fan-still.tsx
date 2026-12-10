"use client";

import { line } from "@visx/vendor/d3-shape";

import { FAN_RUNS, RUN_YEARS } from "@/lib/montecarlo";

import {
  TIER_WIDTHS,
  TONE_MIX,
  VH,
  VW,
  YEAR_POINTS,
  endingRanks,
  firstFan,
  rankWeight,
  tierOf,
  toneBand,
} from "./fan-geometry";

/**
 * The fan's still frame: the runs the canvas first paints, exactly as it paints them (yearly points, 0.1-unit
 * rounding, the same age tiers, widths, tones and fades), so the canvas replaces it with no visible change. Shown
 * before the canvas is ready, without JavaScript, in print and (as the canvas's first picture) under reduced
 * motion.
 *
 * A client component on purpose: its markup is computed from the seed during prerender and again during
 * hydration (the numbers are identical), so the paths are in the HTML once and not repeated in the page's
 * server-component payload. Paths are grouped by age tier and tone band (16 groups), each path carrying only its
 * fade as `opacity`.
 */

const YEARS_I = Array.from({ length: YEAR_POINTS }, (_, i) => i);
const TIERS = [0, 1, 2, 3] as const;
const BANDS = [0, 1, 2, 3] as const;

type Path = { d: string; o: string };
let cache: Path[][][] | null = null;
function still() {
  if (cache) return cache;
  const { units } = firstFan();
  const groups: Path[][][] = TIERS.map(() => BANDS.map(() => []));
  const ranks = endingRanks(units, FAN_RUNS, YEAR_POINTS, RUN_YEARS);
  let r = 0;
  const run = line<number>()
    .x((i) => (i * VW) / RUN_YEARS)
    .y((i) => units[r * YEAR_POINTS + i]);
  for (r = 0; r < FAN_RUNS; r++) {
    // Run r is r runs old in a fan whose oldest is run 0. One path per run, so overlaps build up as on the canvas.
    groups[tierOf(r)][toneBand(ranks[r])].push({ d: run(YEARS_I) ?? "", o: rankWeight(ranks[r]).toFixed(2) });
  }
  cache = groups;
  return cache;
}

const tone = (m: number) => (m === 0 ? "var(--foreground)" : `color-mix(in lab, var(--foreground), var(--series-2) ${m * 100}%)`);

export function FanStill() {
  const groups = still();
  return (
    <div aria-hidden className="absolute inset-0 group-data-[ready]/fan:invisible print:visible!">
      <svg
        viewBox={`0 0 ${VW} ${VH}`}
        preserveAspectRatio="none"
        className="absolute inset-y-0 left-0 h-full w-[calc(100%-var(--strip))] overflow-hidden [&_path]:[vector-effect:non-scaling-stroke]"
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {TIERS.map((t) =>
          BANDS.map((b) => (
            <g
              key={`${t}-${b}`}
              strokeWidth={TIER_WIDTHS[t]}
              style={{ stroke: tone(TONE_MIX[b]), strokeOpacity: `var(--fan-alpha-${t + 1})` }}
            >
              {groups[t][b].map((p, i) => (
                <path key={i} d={p.d} opacity={p.o} />
              ))}
            </g>
          )),
        )}
      </svg>
    </div>
  );
}
