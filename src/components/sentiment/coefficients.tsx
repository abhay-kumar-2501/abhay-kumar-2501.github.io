"use client";

import { useMemo, useState } from "react";
import { LineSubject } from "@visx/annotation";
import { useParentSize } from "@visx/responsive";
import { scaleLinear } from "@visx/scale";
import { Bar, Circle } from "@visx/shape";

import { FigureFrame, type LegendItem } from "@/components/content/figure-frame";
import { useFigureNumbers } from "@/components/sentiment/figure-order";
import raw from "@/data/sentiment.json";
import { formatSigned } from "@/lib/sentiment-format";
import { cn } from "@/lib/utils";

/**
 * Fig. 2 (Fig. 3 once the explorer is open), "What the model kept": the fitted Elastic Net's 15 coefficients, relative to the largest
 * (market_sentiment = -1). Signs exact; magnitudes read from the study's coefficient chart.
 *
 * Each bar is drawn with visx (one shared scaleLinear [-1, 1], Bar, Circle for a zeroed feature, a LineSubject
 * for zero) inside a row that stays a real <button>. Pick a row (click, tap or focus) to read what its sign
 * says: beside the list from `lg` up, under the chosen row below that. Plain names and readings are the old
 * page's; magnitudes come from src/data/sentiment.json.
 */

const FEATURE_COPY: Record<string, { name: string; text?: string }> = {
  market_sentiment: {
    name: "Tone of market news",
    text: "The model reads positive market news as already priced in and bets against it: the more positive the coverage, the lower the next-day return it expects.",
  },
  prob_pos_minus_neg: {
    name: "Positive vs negative probability",
    text: "The same bet against good news, read from how confidently stories score positive versus negative.",
  },
  fed_sentiment: {
    name: "Tone of Fed coverage",
    text: "Coverage of the Federal Reserve carries a little information: it is the only kept topic with a positive weight, so more positive Fed coverage means a slightly higher expected return.",
  },
  std_sentiment: {
    name: "Disagreement across stories",
    text: "When stories disagree, the model expects less: the more split the coverage, the lower the next-day return it expects.",
  },
  log_story_count: { name: "Number of stories (log)", text: "Busy news days show a slight momentum effect (recent moves tend to continue)." },
  sentiment_change_1d: {
    name: "One-day change in tone",
    text: "Sharp improvements in tone tend to fade back (mean-revert). The smallest weight the model kept.",
  },
  mean_sentiment: { name: "Average tone of the day" },
  sentiment_momentum_5d: { name: "Five-day trend in tone" },
  volume_surprise: { name: "Unusually many or few stories" },
  pct_positive_minus_negative: { name: "Share positive vs negative" },
  skew_sentiment: { name: "Lopsidedness of tone" },
  confidence_weighted_sentiment: { name: "Tone, weighted by confidence" },
  sentiment_momentum_20d: { name: "Twenty-day trend in tone" },
  pct_new_stories: { name: "Share of stories that are new" },
  novelty_filtered_sentiment: { name: "Tone of new stories only" },
};

const ZERO_TEXT = "Set to exactly zero by the LASSO (L1) penalty. At our tuned settings the model ignores it.";

type Feature = { id: string; value: number; name: string; text: string };

const FEATURES: readonly Feature[] = (raw.model.coefficients_relative as [string, number][]).map(([id, value]) => ({
  id,
  value,
  name: FEATURE_COPY[id]?.name ?? id,
  text: FEATURE_COPY[id]?.text ?? ZERO_TEXT,
}));

const KEPT = FEATURES.filter((f) => f.value !== 0).length;

const fmt = (v: number) => (v === 0 ? "0" : formatSigned(v, 2, { plus: true }));
const tagFor = (f: Feature) =>
  f.value === 0 ? "Zeroed, weight 0" : `Kept, ${f.value > 0 ? "positive" : "negative"}, ${fmt(f.value)}`;

const H = 12;

/** One row's bar, on the shared [-1, 1] scale, sized to its cell. */
function CoefBar({ value }: { value: number }) {
  const { parentRef, width } = useParentSize<HTMLSpanElement>({ debounceTime: 0 });
  const x = useMemo(() => scaleLinear<number>({ domain: [-1, 1], range: [0, width] }), [width]);
  return (
    <span ref={parentRef} aria-hidden className="relative block h-5">
      {width > 0 && (
        <svg width={width} height={20} className="absolute inset-0 overflow-visible">
          <LineSubject orientation="vertical" x={Math.round(x(0)) + 0.5} min={0} max={20} stroke="var(--border-strong)" strokeWidth={1} />
          {value !== 0 ? (
            <Bar
              x={Math.min(x(0), x(value))}
              y={(20 - H) / 2}
              width={Math.abs(x(value) - x(0))}
              height={H}
              fill={value < 0 ? "var(--data-negative)" : "var(--data-positive)"}
            />
          ) : (
            <Circle cx={x(0)} cy={10} r={3} fill="var(--text-subtle)" />
          )}
        </svg>
      )}
    </span>
  );
}

function Reading({ f, className }: { f: Feature; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <p className="type-small text-muted-foreground tabular">{tagFor(f)}</p>
      <h4 className="type-h4">{f.name}</h4>
      <p className="text-pretty">{f.text}</p>
    </div>
  );
}

const LEGEND: LegendItem[] = [
  { label: "Negative weight", color: "var(--data-negative)", kind: "square" },
  { label: "Positive weight", color: "var(--data-positive)", kind: "square" },
  { label: "Set to zero", color: "var(--text-subtle)", kind: "square" },
];

// Below `sm` the name column gives way so the bars keep at least 6rem.
const ROW_GRID = "grid-cols-[minmax(0,1fr)_6rem_3rem] sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_3.5rem]";

export function Coefficients() {
  const [selected, setSelected] = useState(0);
  const sel = FEATURES[selected];
  const { coefficients: figNumber } = useFigureNumbers();

  return (
    <FigureFrame
      id="coefficients"
      number={figNumber}
      title="What the model kept, scaled to the largest coefficient"
      legend={LEGEND}
      caption={`Coefficients relative to the largest: ${KEPT} of ${FEATURES.length} kept, ${FEATURES.length - KEPT} set to zero. Signs exact; magnitudes read from our coefficient chart.`}
      source="From the final report."
    >
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <ul aria-label="Elastic Net coefficients, relative to the largest" className="flex flex-col">
          {FEATURES.map((f, i) => {
            const kept = f.value !== 0;
            return (
              <li key={f.id}>
                <button
                  type="button"
                  aria-pressed={i === selected}
                  aria-controls={`coef-read-${f.id}`}
                  aria-label={`${f.name} (${f.id}): ${kept ? `${f.value > 0 ? "positive" : "negative"}, relative weight ${Math.abs(f.value).toFixed(2)}` : "zeroed"}`}
                  // Selection changes on click or Enter/Space only, so tabbing past the rows announces nothing.
                  onClick={() => setSelected(i)}
                  className={cn(
                    "grid w-full items-center gap-3 rounded-sm px-2 py-1.5 text-left transition-colors duration-120 hover:bg-accent",
                    ROW_GRID,
                    i === selected && "bg-sunken"
                  )}
                >
                  <span className={cn("type-small", !kept && "text-muted-foreground")}>{f.name}</span>
                  <CoefBar value={f.value} />
                  <span
                    className={cn(
                      "text-right type-small tabular",
                      f.value < 0 ? "text-data-negative" : kept ? "text-foreground" : "text-subtle"
                    )}
                  >
                    {fmt(f.value)}
                  </span>
                </button>
                {/* Below lg the reading sits right under the chosen row. */}
                <div id={`coef-read-${f.id}`} aria-live="polite" className="lg:hidden">
                  {i === selected && <Reading f={f} className="px-2 pt-2 pb-4" />}
                </div>
              </li>
            );
          })}
          <li aria-hidden className="mt-2 px-2 type-caption text-subtle sm:hidden">
            Bars left of the line mean a lower next-day return. Bars right of it mean a higher one.
          </li>
          <li aria-hidden className={cn("mt-2 hidden gap-3 px-2 sm:grid", ROW_GRID)}>
            <span />
            <span className="flex justify-between gap-2 type-caption text-subtle">
              <span>Lower next day</span>
              <span className="text-right">Higher next day</span>
            </span>
            <span />
          </li>
        </ul>

        <div aria-live="polite" className="hidden lg:block lg:self-start">
          <Reading f={sel} />
        </div>
      </div>
    </FigureFrame>
  );
}
