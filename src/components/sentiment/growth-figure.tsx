"use client";

import { useState } from "react";

import { ReplayLine, type ReplayPanel, type ReplayReadout } from "@/components/charts/replay-line";
import { SegmentedControl } from "@/components/ui/toggle-group";
import {
  accuracyRows,
  extremeRow,
  formatDate,
  formatPercent,
  formatSigned,
  growthToPercent,
  holdoutRows,
  maxDrawdown,
  reported,
  validationRows,
} from "@/lib/sentiment";
import { cn } from "@/lib/utils";

/**
 * Fig. 1, "Growth of $1": the old scroll scene as a four-step segmented control (plan §8 verdict table).
 *
 * Built on Liveline (via ReplayLine). Nothing plays by itself: every step opens on its complete window, and
 * Play replays that window as if it were arriving live, then holds. Steps swap instantly. The figure sits in
 * normal flow (no fixed box), so the read-out, plots and buttons can never run into the caption.
 *   1 Validation 2019–23 (295 traced rows), streamed.
 *   2 Holdout from Jan 2, 2024 to mid-2024 (two weeks past the accuracy peak, as on the old page), streamed,
 *     with the rolling 60-day accuracy as a second panel on the same time axis.
 *   3 The break: the same holdout, with Jan–mid 2024 shown at once and the rest streamed. Liveline's one
 *     horizontal reference line marks the strategy's lowest level (Apr 9, 2025).
 *   4 Verdict: the complete holdout, no streaming, with a dashed $1 line.
 * What Liveline cannot draw is stated in text instead of faked on the canvas: the step copy carries the
 * drawdown, the report's figures and the verdict; the legend row above the plot is the read-out (exact row
 * values, live during the replay, final values when it holds, hovered values on hover or keyboard).
 * Every number comes from src/data/sentiment.json (rows or its `reported` blocks).
 */

type StepId = "validate" | "holdout" | "break" | "verdict";

const HEIGHT_MAIN = 300;
const HEIGHT_ACC = 96;
const GAP = 12;

const pctAxis = (v: number) => formatPercent(v / 100, 0);
const pctReadout = (v: number, id: string) =>
  id === "acc" ? formatPercent(v / 100, 2, { plus: false }) : formatPercent(v / 100, 2);

const R = reported.holdout;
const RV = reported.validation;
const RA = reported.accuracy;

const accPeak = extremeRow(accuracyRows, "accuracy", "max")!;
const drawdown = maxDrawdown(holdoutRows, "strategy")!;
// Old page: the holdout step ran to the accuracy peak + 0.03 years.
const midYearEnd = holdoutRows.find((r) => r.year >= accPeak.year + 0.03)!.date;

// Validation starts at $1 on its first day, as in Fig. 2 (the traced rows begin a few days in).
const validationFrom1 = [
  { ...validationRows[0], year: 2019.2, date: new Date(Date.UTC(2019, 2, 15)), buyHold: 1, strategy: 1 },
  ...validationRows.filter((r) => r.year > 2019.2 + 1e-6),
];

const growthSeries = (rows: readonly (typeof holdoutRows)[number][]) => [
  { id: "bh", label: "Buy & hold", color: "--series-1", points: rows.map((r) => ({ date: r.date, value: growthToPercent(r.buyHold) })) },
  { id: "st", label: "Strategy", color: "--series-2", points: rows.map((r) => ({ date: r.date, value: growthToPercent(r.strategy) })) },
];

const accuracyPanel: ReplayPanel = {
  id: "acc",
  height: HEIGHT_ACC,
  ariaLabel: "Rolling 60-day directional accuracy of the strategy, with a 50% coin-flip line",
  formatValue: (v) => `${v.toFixed(0)}%`,
  // Unlabelled, so Liveline draws it dashed (a label would sit on the line itself); the caption names it.
  referenceLine: { value: 50 },
  emptyText: `Accuracy starts ${formatDate(accuracyRows[0].date)}, after 60 trading days`,
  series: [
    { id: "acc", label: "60-day accuracy", color: "--data-neutral", points: accuracyRows.map((r) => ({ date: r.date, value: r.accuracy * 100 })) },
  ],
};

const holdoutGrowth = (extra: Partial<ReplayPanel> = {}): ReplayPanel => ({
  id: "growth",
  height: HEIGHT_MAIN,
  ariaLabel: "Growth of $1 over the holdout, buy and hold against the sentiment strategy",
  formatValue: pctAxis,
  referenceLine: { value: 0 },
  series: growthSeries(holdoutRows),
  ...extra,
});

type Step = {
  id: StepId;
  short: string;
  label: string;
  title: string;
  body: string;
  panels: ReplayPanel[];
  preloadUntil?: Date;
  end?: Date;
  duration: number;
  summary: string;
};

const STEPS: Step[] = [
  {
    id: "validate",
    short: "Validate",
    label: "Step 1: Validation, 2019–2023",
    title: "It caught the COVID rebound. It looked like skill.",
    body: `The strategy fell with the market in the 2020 crash, bounced back much faster, then gave the lead back from late 2021. It averaged ${formatPercent(RV.strategy_ann, 2, { plus: false })} a year (Sharpe ${RV.strategy_sharpe.toFixed(2)}, return per unit of risk) against buy-and-hold’s ${formatPercent(RV.bh_ann, 2, { plus: false })} (${RV.bh_sharpe.toFixed(2)}).`,
    panels: [
      {
        id: "growth",
        height: HEIGHT_MAIN + HEIGHT_ACC + GAP,
        ariaLabel: "Growth of $1 over the validation years 2019 to 2023, buy and hold against the sentiment strategy",
        formatValue: pctAxis,
        referenceLine: { value: 0 },
        series: growthSeries(validationFrom1),
      },
    ],
    duration: 6,
    summary: `Validation, ${formatDate(validationRows[0].date, "month")} to ${formatDate(validationRows.at(-1)!.date, "month")}, traced from the study's charts: buy and hold ends at ${formatPercent(validationRows.at(-1)!.buyHold - 1)}, the strategy at ${formatPercent(validationRows.at(-1)!.strategy - 1)}, both from $1 in mid-March 2019.`,
  },
  {
    id: "holdout",
    short: "Holdout",
    label: "Step 2: Holdout begins, Jan 2024",
    title: "Unseen data. At first, it keeps up.",
    body: `522 trading days the model never saw, and no refitting. Through mid-2024 it tracks the index, then briefly runs ahead in July, and its rolling 60-day hit rate (how often it called the direction right) touches about ${formatPercent(RA.peak, 0, { plus: false })}.`,
    panels: [holdoutGrowth(), accuracyPanel],
    end: midYearEnd,
    duration: 3.5,
    summary: `Holdout from ${formatDate(holdoutRows[1].date)} to ${formatDate(midYearEnd)}: the strategy tracks the index; rolling 60-day accuracy peaks at ${formatPercent(accPeak.accuracy, 2, { plus: false })} on ${formatDate(accPeak.date)}.`,
  },
  {
    id: "break",
    short: "Break",
    label: "Step 3: The break",
    title: "Then the streak runs out.",
    body: `By late 2024 the hit rate falls to about ${formatPercent(RA.trough, 0, { plus: false })}. The April 2025 sell-off takes the strategy to a ${formatPercent(R.strategy_mdd)} maximum drawdown, its worst fall from a peak; buy-and-hold’s worst was ${formatPercent(R.bh_mdd)}.`,
    panels: [
      holdoutGrowth({
        referenceLine: {
          value: growthToPercent(drawdown.trough.strategy),
          // Short enough for a phone-width plot; the −41.08% itself is in the step text.
          label: `Strategy low, ${formatDate(drawdown.trough.date, "short")}`,
        },
      }),
      accuracyPanel,
    ],
    preloadUntil: midYearEnd,
    duration: 5,
    summary: `The strategy peaks on ${formatDate(drawdown.peak.date)} and falls ${formatPercent(drawdown.drawdown)} to its low on ${formatDate(drawdown.trough.date)}; rolling accuracy falls to about ${formatPercent(RA.trough, 0, { plus: false })} in late 2024.`,
  },
  {
    id: "verdict",
    short: "Verdict",
    label: "Step 4: Verdict",
    title: "A coin flip, already priced in.",
    body: `Over the holdout: ${formatPercent(R.strategy_total)} against ${formatPercent(R.bh_total)}. Direction called right: ${formatPercent(R.dir_acc, 2, { plus: false })}. Information coefficient (forecast vs. next-day return) ${formatSigned(R.ic)}, t = ${formatSigned(R.ic_t)}. Sharpe ${formatSigned(R.strategy_sharpe)} against ${formatSigned(R.bh_sharpe)}.`,
    panels: [holdoutGrowth(), accuracyPanel],
    preloadUntil: holdoutRows.at(-1)!.date,
    duration: 7,
    summary: `Holdout ${formatDate(holdoutRows[1].date)} to ${formatDate(holdoutRows.at(-1)!.date)}: buy and hold ${formatPercent(R.bh_total)}, strategy ${formatPercent(R.strategy_total)}.`,
  },
];

// Traced validation rows carry approximate days, so they are read to the month.
const readDate = (d: Date) => (d.getTime() < Date.UTC(2024, 0, 1) ? formatDate(d, "month") : formatDate(d));

function Readout({ r }: { r: ReplayReadout }) {
  return (
    <div className="mb-2 flex min-h-[3lh] flex-col gap-0.5 type-caption tabular-nums" aria-hidden>
      <span className="text-subtle">{r.date ? readDate(r.date) : " "}</span>
      <span className="flex flex-wrap gap-x-4">
        {r.entries.map((e) => (
          <span key={`${e.panelId}:${e.id}`} className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 shrink-0" style={{ background: e.color }} />
            <span>{e.label}</span>
            <span className={cn("font-semibold", e.value !== null && e.value < 0 && e.id !== "acc" && "text-data-negative")}>
              {e.value === null ? "–" : pctReadout(e.value, e.id)}
            </span>
          </span>
        ))}
      </span>
    </div>
  );
}

export function GrowthFigure({ className, title = "Growth of $1, validation then holdout" }: { className?: string; title?: string }) {
  const [step, setStep] = useState<StepId>("validate");
  const current = STEPS.find((s) => s.id === step)!;

  return (
    <figure className={cn("flex flex-col gap-4", className)}>
      <header className="flex flex-col gap-3">
        <h3 className="type-h3">{title}</h3>
        <SegmentedControl
          aria-label="Fig. 1 step"
          value={step}
          onValueChange={setStep}
          options={STEPS.map((s, i) => ({
            value: s.id,
            label: (
              <>
                <span className="max-sm:sr-only">{i + 1}&nbsp;</span>
                {s.short}
              </>
            ),
          }))}
          className="max-w-full"
        />
      </header>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="min-w-0">
          <ReplayLine
            key={current.id}
            panels={current.panels}
            end={current.end}
            preloadUntil={current.preloadUntil}
            duration={current.duration}
            autoPlay={false}
            gap={GAP}
            formatReadout={pctReadout}
            renderReadout={(r) => <Readout r={r} />}
            describeReadout={(r) =>
              [r.date ? readDate(r.date) : "", ...r.entries.map((e) => `${e.label} ${e.value === null ? "no data" : pctReadout(e.value, e.id)}`)]
                .filter(Boolean)
                .join(", ")
            }
            description={<p>{current.summary}</p>}
          />
        </div>
        <div aria-live="polite" className="flex flex-col gap-2">
          <p className="type-small text-muted-foreground">{current.label}</p>
          <h4 className="type-h4">{current.title}</h4>
          <p className="type-body text-pretty">{current.body}</p>
        </div>
      </div>
      <figcaption className="type-caption text-muted-foreground">
        <span className="font-semibold text-foreground">Fig. 1.</span> Growth of $1: validation, then the 2024–26
        holdout, with rolling 60-day accuracy beneath. Values are change from $1; the dashed lines mark $1 and
        50% accuracy, a coin flip.
        <br />
        Holdout from the instructor’s daily results; validation traced from our charts.
      </figcaption>
    </figure>
  );
}
