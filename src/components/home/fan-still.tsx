"use client";

import { useId } from "react";
import { line } from "@visx/vendor/d3-shape";

import { FAN_RUNS, RUN_YEARS } from "@/lib/montecarlo";

import {
  BUCKETS,
  FADE_FLOOR,
  FADE_TO,
  FAN_WIDTH,
  VH,
  VW,
  YEAR_POINTS,
  bucketOf,
  bucketWeight,
  endingRanks,
  pinnedDrawn,
} from "./fan-geometry";

/**
 * Layers shown only as the still: without JavaScript, in print, and under reduced motion until the canvas is ready
 * (its first picture is then this one). With JavaScript and motion they are hidden from the first paint
 * (`html.js`, set by public/theme.js), so a visitor never sees a finished fan flash and clear before the run.
 */
export const STILL_ONLY = "motion-safe:[.js_&]:invisible group-data-[ready]/fan:invisible print:visible!";

/**
 * The fan's still frame: the pinned seed's 600 drawn runs in the finished ramp, exactly as the canvas paints them at
 * rest (yearly points, 0.1-unit rounding, the same buckets, width, alphas and fade-in from $1).
 *
 * A client component on purpose: its markup is computed from the seed during prerender and again during
 * hydration (the numbers are identical), so the paths are in the HTML once and not repeated in the page's
 * server-component payload. One group per bucket; one path per run, so overlaps build up as on the canvas.
 */

const YEARS_I = Array.from({ length: YEAR_POINTS }, (_, i) => i);
const BUCKET_I = Array.from({ length: BUCKETS }, (_, i) => i);

let cache: string[][] | null = null;
function still() {
  if (cache) return cache;
  const { units } = pinnedDrawn();
  const groups: string[][] = BUCKET_I.map(() => []);
  const ranks = endingRanks(units, FAN_RUNS, YEAR_POINTS, RUN_YEARS);
  let r = 0;
  const run = line<number>()
    .x((i) => (i * VW) / RUN_YEARS)
    .y((i) => units[r * YEAR_POINTS + i]);
  // Oldest first within a bucket, as the canvas draws them.
  for (r = 0; r < FAN_RUNS; r++) groups[bucketOf(ranks[r])].push(run(YEARS_I) ?? "");
  cache = groups;
  return cache;
}

export function FanStill() {
  const groups = still();
  const id = useId();
  return (
    <div aria-hidden className="absolute inset-0">
      <svg
        viewBox={`0 0 ${VW} ${VH}`}
        preserveAspectRatio="none"
        className="absolute inset-y-0 left-0 h-full w-[calc(100%-var(--strip))] overflow-hidden [&_path]:[vector-effect:non-scaling-stroke]"
        fill="none"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <defs>
          <linearGradient id={`${id}g`} gradientUnits="userSpaceOnUse" x1={0} x2={VW * FADE_TO} y1={0} y2={0}>
            <stop offset={0} stopColor="#fff" stopOpacity={FADE_FLOOR} />
            <stop offset={1} stopColor="#fff" />
          </linearGradient>
          <mask id={`${id}m`} maskUnits="userSpaceOnUse" x={0} y={0} width={VW} height={VH}>
            <rect width={VW} height={VH} fill={`url(#${id}g)`} />
          </mask>
        </defs>
        <g mask={`url(#${id}m)`} stroke="var(--foreground)" strokeWidth={FAN_WIDTH}>
          {BUCKET_I.map((b) => (
            <g key={b} style={{ strokeOpacity: `calc(var(--fan-alpha) * ${bucketWeight(b).toFixed(4)})` }}>
              {groups[b].map((d, i) => (
                <path key={i} d={d} />
              ))}
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
