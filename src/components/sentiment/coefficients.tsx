"use client";

import { useState } from "react";
import { LineSubject } from "@visx/annotation";
import { useParentSize } from "@visx/responsive";
import { scaleLinear } from "@visx/scale";
import { Bar } from "@visx/shape";

import raw from "@/data/sentiment.json";
import { cn } from "@/lib/utils";

/**
 * Fig. 3, "What the model kept": the fitted Elastic Net's 15 coefficients, relative to the largest
 * (market_sentiment = −1). Signs exact; magnitudes read from the study's coefficient chart.
 *
 * Ported from the old page's bar list; each bar is drawn with visx (one shared scaleLinear [−1, 1], Bar, a
 * LineSubject for zero) inside a row that stays a real <button>. Pick a row (click, tap or focus) to read what
 * its sign says: beside the list from `lg` up, inline under the chosen row below that. The old
 * LASSO ↔ Ridge mix slider was a conceptual illustration, not a fitted result, and is cut (plan: keep the bars).
 * Magnitudes come from src/data/sentiment.json; the plain names and readings are the old page's, word for word.
 */

const PLAIN: Record<string, { name: string; text?: string }> = {
  market_sentiment: {
    name: "Tone of market news",
    text: "Positive market news is already priced in. The model bets against it: the brighter the coverage, the weaker the next day it expects.",
  },
  prob_pos_minus_neg: {
    name: "Positive vs negative probability",
    text: "The same bet against good news, read from how confidently stories score positive versus negative.",
  },
  fed_sentiment: {
    name: "Tone of Fed coverage",
    text: "Coverage of the Federal Reserve carries a little information: the one kept topic whose tone leans the same way as the next day’s return.",
  },
  std_sentiment: {
    name: "Disagreement across stories",
    text: "Days when stories disagree carry an uncertainty discount: the more split the coverage, the less the model expects.",
  },
  log_story_count: { name: "Number of stories (log)", text: "Busy news days show a slight momentum effect." },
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
  name: PLAIN[id]?.name ?? id,
  text: PLAIN[id]?.text ?? ZERO_TEXT,
}));

const KEPT = FEATURES.filter((f) => f.value !== 0).length;

const fmt = (v: number) => (v === 0 ? "0" : `${v > 0 ? "+" : "−"}${Math.abs(v).toFixed(2)}`);
const tagFor = (f: Feature) =>
  f.value === 0 ? "Zeroed, weight 0" : `Kept, ${f.value > 0 ? "positive" : "negative"}, ${fmt(f.value)}`;

const H = 12;

/** One row's bar, on the shared [−1, 1] scale, sized to its cell. */
function CoefBar({ value }: { value: number }) {
  const { parentRef, width } = useParentSize<HTMLSpanElement>({ debounceTime: 0 });
  const x = scaleLinear<number>({ domain: [-1, 1], range: [0, width] });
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
              fill={value < 0 ? "var(--data-negative)" : "var(--primary)"}
            />
          ) : (
            <circle cx={x(0)} cy={10} r={3} className="fill-subtle" />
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
      <p className="type-caption text-subtle">{f.id}</p>
    </div>
  );
}

export function Coefficients() {
  const [selected, setSelected] = useState(0);
  const sel = FEATURES[selected];

  return (
    <figure className="my-12" id="coefficients">
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-8">
        <h3 className="type-h3">What each feature’s sign says</h3>
        <p className="type-small text-muted-foreground tabular">
          {KEPT} of {FEATURES.length} kept, {FEATURES.length - KEPT} set to zero
        </p>
      </header>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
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
                  onClick={() => setSelected(i)}
                  onFocus={() => setSelected(i)}
                  className={cn(
                    "grid w-full grid-cols-[minmax(0,11rem)_minmax(0,1fr)_3.5rem] items-center gap-3 rounded-sm px-2 py-1.5 text-left transition-colors duration-120 hover:bg-accent sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_3.5rem]",
                    i === selected && "bg-accent"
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
          <li aria-hidden className="mt-2 grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)_3.5rem] gap-3 px-2 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_3.5rem]">
            <span />
            <span className="flex justify-between gap-2 type-caption whitespace-nowrap text-subtle">
              <span>− lower next day</span>
              <span>higher +</span>
            </span>
            <span />
          </li>
        </ul>

        <div aria-live="polite" className="hidden lg:sticky lg:top-24 lg:block lg:self-start">
          <Reading f={sel} />
        </div>
      </div>

      <figcaption className="mt-4 max-w-caption type-caption">
        <span className="font-semibold">Fig. 3. </span>
        Coefficients relative to the largest. Signs exact; magnitudes read from our coefficient chart.
        <span className="mt-1 block text-muted-foreground">From the final report.</span>
      </figcaption>
    </figure>
  );
}
