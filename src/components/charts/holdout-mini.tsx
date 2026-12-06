import { decimateIndices, formatDate, formatPercent, holdoutRows } from "@/lib/sentiment";
import { cn } from "@/lib/utils";

import { StaticLineChart } from "./static-line-chart";

/**
 * HoldoutMiniChart: the small real-data chart for the sentiment case (Work list row, Home case card).
 * Strategy against buy & hold over the 523 holdout rows, end values labelled, no axes.
 *
 * Static SVG, not Liveline, on purpose: the plan asks for a still summary with no hover hairline, and this
 * renders in the static HTML (visible before hydration, no layout shift), costs no draw loop on pages that
 * show it next to other content, and can follow the plan's label rules exactly (a negative end value in
 * --data-negative with a real minus sign), which Liveline's tip labels cannot.
 *
 * Drawing uses a min/max decimation (src/lib/sentiment.ts `decimateIndices`, 90 buckets): the first and last
 * rows and each bucket's highs and lows are kept, nothing is interpolated. End labels come from the last row
 * (= the report's +47.09% and −12.95%).
 *
 * <HoldoutMiniChart className="w-full" height={120} />
 */

const idx = decimateIndices(
  [holdoutRows.map((r) => r.buyHold), holdoutRows.map((r) => r.strategy)],
  90,
);
const xs = idx.map((i) => holdoutRows[i].date.getTime());
const bh = idx.map((i) => holdoutRows[i].buyHold);
const st = idx.map((i) => holdoutRows[i].strategy);
const last = holdoutRows[holdoutRows.length - 1];
const bhEnd = last.buyHold - 1;
const stEnd = last.strategy - 1;
const first = holdoutRows[1].date;

export function HoldoutMiniChart({
  height = 120,
  className,
  showKey = true,
}: {
  height?: number;
  className?: string;
  /** Show the one-line key under the plot (default true). */
  showKey?: boolean;
}) {
  const label = `Holdout ${formatDate(first, "month")} to ${formatDate(last.date, "month")}: growth of $1, buy and hold ${formatPercent(bhEnd)}, the sentiment strategy ${formatPercent(stEnd)}.`;
  const colorFor = (v: number, c: string) => (v < 0 ? "var(--data-negative)" : c);
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <StaticLineChart
        height={height}
        ariaLabel={label}
        x={xs}
        reference={1}
        gridLines={0}
        labelGutter={68}
        series={[
          { id: "bh", color: "var(--series-1)", values: bh, width: 1.5, endLabel: formatPercent(bhEnd), endLabelColor: colorFor(bhEnd, "var(--series-1)") },
          { id: "st", color: "var(--series-2)", values: st, width: 1.5, endLabel: formatPercent(stEnd), endLabelColor: colorFor(stEnd, "var(--series-2)") },
        ]}
      />
      {/* Key order follows the lines' end positions: buy & hold ends on top. */}
      {showKey ? (
        <p className="flex flex-wrap gap-x-4 type-caption text-muted-foreground" aria-hidden>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 bg-series-1" /> Buy &amp; hold
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 bg-series-2" /> Strategy
          </span>
          <span>
            {formatDate(first, "month")} to {formatDate(last.date, "month")}
          </span>
        </p>
      ) : null}
    </div>
  );
}
