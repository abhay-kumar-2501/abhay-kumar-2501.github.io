"use client";

import { useState } from "react";

import { ReplayLine, type ReplayPanel, type ReplayReadout } from "@/components/charts/replay-line";
import { FigureFrame, type LegendItem } from "@/components/content/figure-frame";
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
 * Fig. 1, "Growth of $1, validation then holdout", in four steps chosen with a segmented control.
 *
 * Built on Liveline (via ReplayLine). Nothing plays by itself: every step opens on its complete window, drawn
 * finished in its first frame, and Play replays that window as if it were arriving live, then holds. One
 * ReplayLine serves all four steps; a step change swaps its data. The figure sits in normal flow.
 *   1 Validation 2019 to 2023 (295 traced rows).
 *   2 Holdout from Jan 2, 2024 to mid-2024 (two weeks past the accuracy peak), with the rolling 60-day
 *     accuracy as a second panel on the same time axis.
 *   3 The break: the same holdout, with Jan to mid-2024 shown at once and the rest replayed. Liveline's one
 *     horizontal reference line marks the strategy's lowest level (Apr 9, 2025).
 *   4 Verdict: the complete holdout.
 * What Liveline cannot draw is stated in text instead: the step copy carries the drawdown, the report's
 * figures and the verdict; the line above the plot reads out exact row values (live during a replay, final
 * when it holds, the hovered row on hover or keyboard). Every number comes from src/data/sentiment.json.
 */

type StepId = "validate" | "holdout" | "break" | "verdict";

const HEIGHT_MAIN = 300;
const HEIGHT_ACC = 96;
const GAP = 12;

/** Decimals a tick value needs (0 to 2), so close ticks never round to the same label ("+1%, +1%"). */
const tickDigits = (v: number) => [0, 1].find((d) => Math.abs(Math.round(v * 10 ** d) - v * 10 ** d) < 1e-6) ?? 2;
const pctAxis = (v: number) => formatPercent(v / 100, tickDigits(v));
const pctReadout = (v: number, id: string) =>
  id === "acc" ? formatPercent(v / 100, 2, { plus: false }) : formatPercent(v / 100, 2);

const R = reported.holdout;
const RV = reported.validation;
const RA = reported.accuracy;

const accPeak = extremeRow(accuracyRows, "accuracy", "max")!;
const drawdown = maxDrawdown(holdoutRows, "strategy")!;
// Old page: the holdout step ran to the accuracy peak + 0.03 years.
const midYearEnd = holdoutRows.find((r) => r.year >= accPeak.year + 0.03)!.date;

// Validation starts at $1 on its first day, as in the explorer (the traced rows begin a few days in).
const validationFrom1 = [
  { ...validationRows[0], year: 2019.2, date: new Date(Date.UTC(2019, 2, 15)), buyHold: 1, strategy: 1 },
  ...validationRows.filter((r) => r.year > 2019.2 + 1e-6),
];

const growthSeries = (rows: readonly (typeof holdoutRows)[number][]) => [
  { id: "bh", label: "Buy and hold", color: "--series-1", points: rows.map((r) => ({ date: r.date, value: growthToPercent(r.buyHold) })) },
  { id: "st", label: "Strategy", color: "--series-2", points: rows.map((r) => ({ date: r.date, value: growthToPercent(r.strategy) })) },
];

const accuracyPanel: ReplayPanel = {
  id: "acc",
  height: HEIGHT_ACC,
  ariaLabel: "Rolling 60-day directional accuracy of the strategy, with a 50% coin-flip line",
  formatValue: (v) => `${v.toFixed(tickDigits(v))}%`,
  // Unlabelled, so Liveline draws it dashed (a label would sit on the line itself); the caption names it.
  referenceLine: { value: 50 },
  // Short enough for a phone-width plot; the legend and step copy say it is a 60-day window.
  emptyText: `Accuracy starts ${formatDate(accuracyRows[0].date)}`,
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
    title: "Validation, 2019 to 2023: it caught the COVID rebound and looked like skill",
    body: `The strategy fell with the market in the 2020 crash, bounced back much faster, then gave the lead back from late 2021. It averaged ${formatPercent(RV.strategy_ann, 2, { plus: false })} a year (Sharpe ${RV.strategy_sharpe.toFixed(2)}, return per unit of risk) against ${formatPercent(RV.bh_ann, 2, { plus: false })} (${RV.bh_sharpe.toFixed(2)}) for buy and hold.`,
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
    title: "The holdout begins in Jan 2024, and at first the model keeps up",
    body: `522 trading days the model never saw, and no refitting. Through mid-2024 it tracks the index, then briefly runs ahead in July, and its rolling 60-day hit rate (how often it called the direction right) touches about ${formatPercent(RA.peak, 0, { plus: false })}.`,
    panels: [holdoutGrowth(), accuracyPanel],
    end: midYearEnd,
    duration: 3.5,
    summary: `Holdout from ${formatDate(holdoutRows[1].date)} to ${formatDate(midYearEnd)}: the strategy tracks the index; rolling 60-day accuracy peaks at ${formatPercent(accPeak.accuracy, 2, { plus: false })} on ${formatDate(accPeak.date)}.`,
  },
  {
    id: "break",
    short: "Break",
    title: "Then the streak runs out",
    body: `By late 2024 the hit rate falls to about ${formatPercent(RA.trough, 0, { plus: false })}. The April 2025 sell-off takes the strategy to a ${formatPercent(R.strategy_mdd)} maximum drawdown, its worst fall from a peak; the worst for buy and hold was ${formatPercent(R.bh_mdd)}.`,
    panels: [
      holdoutGrowth({
        referenceLine: {
          value: growthToPercent(drawdown.trough.strategy),
          // Short enough for a phone-width plot; the drawdown itself is in the step text.
          label: `Strategy low, ${formatDate(drawdown.trough.date)}`,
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
    title: "In the end, a coin flip, already priced in",
    body: `Over the holdout the strategy made ${formatPercent(R.strategy_total)} against ${formatPercent(R.bh_total)}. It called the direction right on ${formatPercent(R.dir_acc, 2, { plus: false })} of days. The information coefficient (forecast vs next-day return) was ${formatSigned(R.ic)}, t = ${formatSigned(R.ic_t)}, and the Sharpe ratio ${formatSigned(R.strategy_sharpe)} against ${formatSigned(R.bh_sharpe)}.`,
    panels: [holdoutGrowth(), accuracyPanel],
    preloadUntil: holdoutRows.at(-1)!.date,
    duration: 7,
    summary: `Holdout ${formatDate(holdoutRows[1].date)} to ${formatDate(holdoutRows.at(-1)!.date)}: buy and hold ${formatPercent(R.bh_total)}, strategy ${formatPercent(R.strategy_total)}.`,
  },
];

// Traced validation rows carry approximate days, so they are read to the month.
const readDate = (d: Date) => (d.getTime() < Date.UTC(2024, 0, 1) ? formatDate(d, "month") : formatDate(d));

const LEGEND: LegendItem[] = [
  { label: "Buy and hold", color: "var(--series-1)" },
  { label: "Strategy", color: "var(--series-2)" },
  { label: "60-day accuracy (from step 2)", color: "var(--data-neutral)" },
  { label: "$1 and 50%, a coin flip", color: "var(--annotation)", kind: "dashed" },
];

/** The line above the plot: the date read out, then each series' exact value. */
function Readout({ r }: { r: ReplayReadout }) {
  return (
    <p className="mb-2 flex min-h-[2lh] flex-wrap gap-x-4 type-caption tabular" aria-hidden>
      <span className="w-full text-subtle sm:w-auto">{r.date ? readDate(r.date) : " "}</span>
      {r.entries.map((e) => (
        <span key={`${e.panelId}:${e.id}`}>
          {e.label}{" "}
          <span className={cn("font-semibold", e.value !== null && e.value < 0 && e.id !== "acc" && "text-data-negative")}>
            {e.value === null ? "no data" : pctReadout(e.value, e.id)}
          </span>
        </span>
      ))}
    </p>
  );
}

export function GrowthFigure({ className }: { className?: string }) {
  const [step, setStep] = useState<StepId>("validate");
  const current = STEPS.find((s) => s.id === step)!;

  return (
    <FigureFrame
      number={1}
      title="Growth of $1, validation then holdout"
      legend={LEGEND}
      className={cn("my-0", className)}
      controls={
        <SegmentedControl
          aria-label="Fig. 1 step"
          value={step}
          onValueChange={setStep}
          options={STEPS.map((s) => ({ value: s.id, label: s.short }))}
          className="max-w-full"
        />
      }
      caption="Growth of $1: validation, then the 2024 to 2026 holdout, with rolling 60-day accuracy beneath. Accuracy is an average over the last 60 trading days, so it starts in late March 2024. Values show the change from $1; the dashed lines mark $1 and 50% accuracy, a coin flip."
      source="Holdout from the instructor's daily results; validation traced from our charts."
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="min-w-0">
          <ReplayLine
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
          <h4 className="type-h4">{current.title}</h4>
          <p className="type-body text-pretty">{current.body}</p>
        </div>
      </div>
    </FigureFrame>
  );
}
