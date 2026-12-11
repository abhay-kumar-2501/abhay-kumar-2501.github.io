import { scaleLinear, scaleLog } from "@visx/scale";
import { Line, LinePath } from "@visx/shape";

import { ExternalLink, TextLink } from "@/components/content/links";
import data from "@/data/sp-real-return.json";
import { MONTHS } from "@/lib/format";
import { RUN_MONTHS } from "@/lib/montecarlo";
import { cn } from "@/lib/utils";

import { FanDensity, FanMedianStill, FanSimLines, HISTORY, SIM, SIM_BAR, topOf } from "./fan-chrome";
import { INDEX, VH, Y_DOMAIN } from "./fan-geometry";
import { FanDescription, FanEndLabels, FanReadout } from "./fan-readout";
import { FanStill } from "./fan-still";
import { HistoryReading } from "./history-reading";
import { MonteCarloStage } from "./monte-carlo-stage";

const money = (v: number) => `$${v.toFixed(2)}`;
const PINNED = { p10: SIM.p10, p50: SIM.median, p90: SIM.p90 };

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
 *   at $1. It is the given: in the HTML from the first paint, never animated.
 * - Right of it, the future, run in the visitor's browser once the plot is on screen: 10,000 simulated 20-year runs
 *   of $1, each made of 20 historical calendar years drawn at random (src/lib/montecarlo.ts). The first 600 are
 *   drawn by pens as they are computed (ochre while in progress, ink once counted), the rest are counted into the
 *   density field and the density bar, then the endings are sorted and the median is drawn (fan-schedule.ts,
 *   fan-store.ts, fan-view.ts). The end labels (90th, Median, 10th of the runs so far) sit right of the bar and end on
 *   the container's right edge. No frames and no grid: the $1 baseline is the only reference line.
 * - Above the plot's right half, the readout row (fan-readout.tsx): the counter, "Skip to the end" or "Run again",
 *   and one sentence saying what the system is doing. Nothing sits over the plot.
 * - The join, where history ends at $1 and every run starts, is the container's centre from 768px (the line between
 *   grid columns 6 and 7, under the gap between the text and the fact table); below 768px the history takes a
 *   third.
 * - Under it, the dates and years, then one caption sentence (no simulated figures, so it can never disagree with
 *   the labels), "How this chart works" and the source. The still (the pinned seed's finished fan) is in the HTML for
 *   no JavaScript, print and reduced motion.
 */
export function MonteCarloFan({ className }: { className?: string }) {
  return (
    <figure className={cn(GUTTER, className)}>
      <FanDescription
        lead={`U.S. stocks after inflation from ${PAST_FROM} to ${PAST_TO}, rebased to $1, followed by a simulation of the next 20 years: each run is made of 20 historical years drawn at random. In history's ${HISTORY.count.toLocaleString("en-US")} 20-year stretches the middle result was ${money(HISTORY.median)}.`}
        pinned={PINNED}
      />
      <div className="md:grid md:grid-cols-2">
        <FanReadout pinned={PINNED} className="md:col-start-2" />
      </div>
      <div className="grid h-[240px] grid-cols-[1fr_2fr] sm:h-[320px] md:grid-cols-2 lg:h-[400px]">
        <HistoryPanel />
        <div className="relative h-full pr-[var(--gutter)]">
          <MonteCarloStage
            className="h-full"
            still={
              <>
                <FanDensity />
                <FanStill />
                <FanMedianStill />
              </>
            }
            chrome={<FanSimLines />}
            bar={SIM_BAR}
          />
          <FanEndLabels pinned={PINNED} />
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
      <figcaption className="mt-4 type-caption text-subtle">
        U.S. stocks after inflation from {PAST_FROM} to {PAST_TO}, then {SIM.runs.toLocaleString("en-US")} simulated
        20-year runs, each built from historical years since 1871 and run in your browser. The first 600 are drawn.{" "}
        <TextLink href="#fan" className="whitespace-nowrap">
          How this chart works
        </TextLink>{" "}
        <span className="whitespace-nowrap">
          <ExternalLink href="https://shillerdata.com/" tone="nav">
            Source: Robert Shiller
          </ExternalLink>
        </span>
      </figcaption>
    </figure>
  );
}
