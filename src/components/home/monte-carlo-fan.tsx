import { scaleLinear, scaleLog } from "@visx/scale";
import { Line, LinePath } from "@visx/shape";

import { ExternalLink, TextLink } from "@/components/content/links";
import data from "@/data/sp-real-return.json";
import { MONTHS } from "@/lib/format";
import { RUN_MONTHS } from "@/lib/montecarlo";
import { cn } from "@/lib/utils";

import { FanDensity, FanSimLines, HISTORY, SIM, SIM_ENDS, SIM_MEDIANS, topOf } from "./fan-chrome";
import { INDEX, VH, Y_DOMAIN } from "./fan-geometry";
import { HistoryReading } from "./history-reading";
import { FanPauseButton, MonteCarloStage } from "./monte-carlo-stage";

const money = (v: number) => `$${v.toFixed(2)}`;

/** The last 20 years of the index (241 months), rebased so the latest month is $1. */
const PAST = INDEX.slice(-(RUN_MONTHS + 1));
const LATEST = PAST[PAST.length - 1];
const [START_YEAR, START_MONTH] = data.start.split("-").map(Number);
const monthName = (i: number) => {
  const m = START_MONTH - 1 + i;
  return `${MONTHS[m % 12]} ${START_YEAR + Math.floor(m / 12)}`;
};
const PAST_FROM = monthName(INDEX.length - 1 - RUN_MONTHS);
const PAST_TO = monthName(INDEX.length - 1);

const W = 240;
const px = scaleLinear<number>({ domain: [0, RUN_MONTHS], range: [0, W] });
const py = scaleLog<number>({ domain: Y_DOMAIN, range: [VH, 0] });
const REBASED = PAST.map((v) => v / LATEST);
const START = (() => {
  const m = START_MONTH - 1 + INDEX.length - 1 - RUN_MONTHS;
  return { year: START_YEAR + Math.floor(m / 12), month0: m % 12 };
})();

const MARK = "pointer-events-none absolute type-caption leading-none whitespace-nowrap text-subtle tabular";
/** The end labels' gutter right of the density bar, and the bar's own width (as the stage sets it). */
const GUTTER = "[--gutter:6rem] [--strip:16px] sm:[--gutter:7rem] sm:[--strip:22px]";

/**
 * The history panel, left of the join: the index's last 20 years after inflation, rebased to $1 at the latest
 * month, as one 1.5px ink line on the fan's own log scale. No grid and no frame: only the $1 baseline, a faint
 * hairline that runs on through the fan, labelled "$1" under its line at the container's left edge (the line is far
 * below it there). Hovering reads any month (HistoryReading).
 */
function HistoryPanel() {
  return (
    <HistoryReading values={REBASED} start={START} latest={PAST_TO}>
      <svg viewBox={`0 0 ${W} ${VH}`} preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full overflow-visible">
        <Line
          from={{ x: 0, y: py(1) }}
          to={{ x: W, y: py(1) }}
          stroke="var(--border-strong)"
          strokeOpacity={0.35}
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
        <LinePath
          data={REBASED}
          x={(_, i) => px(i)}
          y={(v) => py(v)}
          stroke="var(--foreground)"
          strokeWidth={1.5}
          strokeLinejoin="round"
          strokeLinecap="round"
          fill="none"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span aria-hidden className={cn(MARK, "left-0 pt-1")} style={{ top: topOf(1) }}>
        $1
      </span>
    </HistoryReading>
  );
}

/**
 * The Home hero's chart, the full container width under the text and the fact table, on one centre axis:
 *
 * - Left of the join, the past (HistoryPanel): U.S. stocks after inflation over the last 20 years of the data, ending
 *   at $1. Right of it, the future: the latest 600 of 10,000 and more simulated 20-year runs of $1, each made of 20
 *   historical calendar years drawn at random (src/lib/montecarlo.ts), over a faint density underlay of the 10,000
 *   runs the page starts with, with the simulation's median (1.75px ink); the run in progress is the one ochre line.
 *   No frames and no grid: the $1 baseline is the only reference line, and both halves read on hover. The density bar sits at the 20-year edge; the end labels (the same three
 *   percentiles, from the same 10,000 runs) sit right of it and end on the container's right edge.
 * - The join, where history ends at $1 and every run starts, is the container's centre from 768px (the line between
 *   grid columns 6 and 7, under the gap between the text and the fact table); below 768px the history takes a
 *   third.
 * - Under it, the dates and years, then one caption sentence with the figures, "How this chart works", the source and
 *   Pause. The canvas, clock and store are client code (monte-carlo-stage.tsx, fan-store.ts, fan-view.ts); the still
 *   frame under the canvas is in the HTML.
 */
export function MonteCarloFan({ className }: { className?: string }) {
  return (
    <figure className={cn(GUTTER, className)}>
      <p className="sr-only">
        U.S. stocks after inflation from {PAST_FROM} to {PAST_TO}, rebased to $1, followed by a simulation of the next
        20 years, repeated: each run is made of 20 historical years drawn at random. Of the first{" "}
        {SIM.runs.toLocaleString("en-US")} runs, the middle one ends at {money(SIM.median)}, 1 in 10 ends below{" "}
        {money(SIM.p10)} and 1 in 10 above {money(SIM.p90)}. In history&apos;s {HISTORY.count.toLocaleString("en-US")}{" "}
        20-year stretches the middle result was {money(HISTORY.median)}.
      </p>
      <div className="grid h-[240px] grid-cols-[1fr_2fr] sm:h-[320px] md:grid-cols-2 lg:h-[400px]">
        <HistoryPanel />
        <div className="relative h-full pr-[var(--gutter)]">
          <MonteCarloStage className="h-full" underlay={<FanDensity />} chrome={<FanSimLines />} medians={SIM_MEDIANS} />
          {SIM_ENDS.map(({ label, value }) => (
            <span
              key={label}
              aria-hidden
              className={cn(MARK, "right-0 flex w-[calc(var(--gutter)-8px)] justify-between gap-1 -translate-y-1/2", label === "Median" && "text-foreground")}
              style={{ top: topOf(value) }}
            >
              <span>{label}</span>
              <span>{money(value)}</span>
            </span>
          ))}
        </div>
      </div>
      <div aria-hidden className="grid h-5 grid-cols-[1fr_2fr] md:grid-cols-2">
        <div className="relative">
          <span className={cn(MARK, "top-1 left-0")}>{PAST_FROM}</span>
          <span className={cn(MARK, "top-1 right-0 translate-x-1/2")}>{PAST_TO}</span>
        </div>
        <div className="relative mr-[calc(var(--gutter)+var(--strip))]">
          <span className={cn(MARK, "top-1 left-1/2 hidden -translate-x-1/2 sm:block")}>10 years</span>
          <span className={cn(MARK, "top-1 right-0")}>20 years</span>
        </div>
      </div>
      <figcaption className="mt-4 flex items-start gap-x-4 type-caption text-subtle">
        <span className="min-w-0 flex-1">
          U.S. stocks after inflation from {PAST_FROM} to {PAST_TO}, then 600 of {SIM.runs.toLocaleString("en-US")}{" "}
          simulated 20-year runs, each built from historical years since 1871. The middle run ends at{" "}
          {money(SIM.median)}, and 1 in 10 ends below {money(SIM.p10)}.{" "}
          <TextLink href="#fan" className="whitespace-nowrap">
            How this chart works
          </TextLink>{" "}
          <span className="whitespace-nowrap">
            <ExternalLink href="https://shillerdata.com/" tone="nav">
              Source: Robert Shiller
            </ExternalLink>
          </span>
        </span>
        <FanPauseButton className="-my-2 shrink-0" />
      </figcaption>
    </figure>
  );
}
