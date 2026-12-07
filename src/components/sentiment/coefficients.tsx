"use client";

import { useState } from "react";

import raw from "@/data/sentiment.json";
import { cn } from "@/lib/utils";

/**
 * Fig. 3, "What the model kept": the fitted Elastic Net's 15 coefficients, relative to the largest
 * (market_sentiment = −1). Signs exact; magnitudes read from the study's coefficient chart.
 *
 * Ported from the old page's bar list. Pick a row (click, tap or focus) to read what its sign says. The old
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
            const width = `${Math.abs(f.value) * 50}%`;
            return (
              <li key={f.id}>
                <button
                  type="button"
                  aria-pressed={i === selected}
                  aria-label={`${f.name} (${f.id}): ${kept ? `${f.value > 0 ? "positive" : "negative"}, relative weight ${Math.abs(f.value).toFixed(2)}` : "zeroed"}`}
                  onClick={() => setSelected(i)}
                  onFocus={() => setSelected(i)}
                  className={cn(
                    "grid w-full grid-cols-[minmax(0,11rem)_minmax(0,1fr)_3.5rem] items-center gap-3 rounded-sm px-2 py-1.5 text-left transition-colors duration-120 hover:bg-accent sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_3.5rem]",
                    i === selected && "bg-accent"
                  )}
                >
                  <span className={cn("type-small", !kept && "text-muted-foreground")}>{f.name}</span>
                  <span aria-hidden className="relative h-3">
                    <span className="absolute inset-y-[-4px] left-1/2 w-px bg-strong" />
                    {kept ? (
                      <span
                        className="absolute inset-y-0"
                        style={{
                          width,
                          background: f.value < 0 ? "var(--data-negative)" : "var(--primary)",
                          ...(f.value < 0 ? { right: "50%" } : { left: "50%" }),
                        }}
                      />
                    ) : (
                      <span className="absolute top-1/2 left-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-subtle" />
                    )}
                  </span>
                  <span
                    className={cn(
                      "text-right type-small tabular",
                      f.value < 0 ? "text-data-negative" : kept ? "text-foreground" : "text-subtle"
                    )}
                  >
                    {fmt(f.value)}
                  </span>
                </button>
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

        <div aria-live="polite" className="flex flex-col gap-2 lg:sticky lg:top-24 lg:self-start">
          <p className="type-small text-muted-foreground tabular">{tagFor(sel)}</p>
          <h4 className="type-h4">{sel.name}</h4>
          <p className="text-pretty">{sel.text}</p>
          <p className="type-caption text-subtle">{sel.id}</p>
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
