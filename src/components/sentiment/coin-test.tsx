"use client";

import { useMemo, useState } from "react";

import { FootnoteRef } from "@/components/content/footnote-ref";
import { note } from "@/components/sentiment/notes";
import { Button } from "@/components/ui/button";
import { accuracyRows, formatDate } from "@/lib/sentiment";

/**
 * Fig. 4, the coin test: "Was 66% ever evidence?" The model's rolling 60-day accuracy over the 522 holdout days,
 * against the rolling 60-day hit rates of fair coins the visitor flips (simulated here, new every visit).
 *
 * The sentence and the read-out are the old page's, word for word; they come from 2,000 seeded coins (note 8),
 * so they stand without JavaScript. The figure is a still SVG redrawn on each flip: no animation.
 * Colours: the model in --data-neutral (heavy), the visitor's coins in --series-3 (the visitor's own marks),
 * 50% dashed in --annotation, the 95% range for a fair coin over all 522 days as a --grid band at the right.
 */

const DAYS = 522;
const WINDOW = 60;
const MAX_COINS = 40;
const RULE = 0.66;

const W = 1000;
const H = 300;
const Y_MIN = 0.2;
const Y_MAX = 0.8;
const BAND_W = 40;
const PLOT_W = W - BAND_W - 16;

// 95% range for a fair coin over all 522 days: p ± 1.96·√(p(1−p)/522) = 45.7% to 54.3%.
const HALF = 1.96 * Math.sqrt(0.25 / DAYS);

const y = (v: number) => H - ((v - Y_MIN) / (Y_MAX - Y_MIN)) * H;
const xAt = (i: number, n: number) => (i / Math.max(1, n - 1)) * PLOT_W;

function flipCoin(): { rolling: number[]; total: number; hitRule: boolean } {
  const flips = new Uint8Array(DAYS);
  for (let i = 0; i < DAYS; i++) flips[i] = Math.random() < 0.5 ? 1 : 0;
  const rolling: number[] = [];
  let sum = 0;
  let total = 0;
  let hitRule = false;
  for (let i = 0; i < DAYS; i++) {
    sum += flips[i];
    total += flips[i];
    if (i >= WINDOW) sum -= flips[i - WINDOW];
    if (i >= WINDOW - 1) {
      const r = sum / WINDOW;
      rolling.push(r);
      if (r >= RULE) hitRule = true;
    }
  }
  return { rolling, total: total / DAYS, hitRule };
}

const path = (values: readonly number[]) =>
  values.map((v, i) => `${i === 0 ? "M" : "L"}${xAt(i, values.length).toFixed(1)},${y(v).toFixed(1)}`).join("");

export function CoinTest() {
  const [coins, setCoins] = useState<ReturnType<typeof flipCoin>[]>([]);
  const model = useMemo(() => accuracyRows.map((r) => r.accuracy), []);
  const modelPath = useMemo(() => path(model), [model]);

  const flip = (n: number) => setCoins((c) => [...c, ...Array.from({ length: n }, flipCoin)].slice(-MAX_COINS));
  const hits = coins.filter((c) => c.hitRule).length;
  const last = coins.at(-1);

  return (
    <div id="coin" className="my-12 scroll-mt-24">
      <p className="type-lede max-w-measure">
        Was 66% ever evidence? Flip a 50% coin 522 times and track its 60-day hit rate, the way we tracked the model.
        <FootnoteRef n={8} note={note(8)} />
      </p>
      <p className="mt-4 max-w-measure" aria-live="polite">
        About <strong>1 fair coin in 4</strong> has a 60-day stretch at 66% or better somewhere in 522 days. About 1 in 4
        has one at 34% or worse. Over all 522 days a fair coin lands between 45.7% and 54.3%. The model: 49.81%.
      </p>

      <figure className="mt-8">
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => flip(1)}>Flip a coin</Button>
          <Button variant="outline" onClick={() => flip(10)}>
            Flip 10
          </Button>
          <Button variant="ghost" onClick={() => setCoins([])} disabled={coins.length === 0}>
            Clear
          </Button>
        </div>
        <p className="mt-3 min-h-6 type-small text-muted-foreground tabular" aria-live="polite">
          {coins.length === 0
            ? "No coins flipped yet."
            : `${coins.length} ${coins.length === 1 ? "coin" : "coins"} flipped${coins.length === MAX_COINS ? " (showing the last 40)" : ""}. ${hits} reached 66% or better over some 60-day stretch.${last ? ` The last one finished at ${(last.total * 100).toFixed(1)}%.` : ""}`}
        </p>

        <div className="relative mt-4 ml-9" style={{ height: H }}>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible border-b border-l border-strong"
            role="img"
            aria-label={`The model's rolling 60-day accuracy over the 522 holdout days, which peaks near 66% in mid-2024 and falls to about 33% by late 2024, drawn against ${coins.length === 0 ? "no simulated coins yet" : `the rolling hit rates of ${coins.length} simulated coins`}, with the range where 95% of such coins finish over all 522 days and the model's 49.81% marked at the right.`}
          >
            {[0.3, 0.4, 0.6, 0.7].map((v) => (
              <line key={v} x1={0} x2={PLOT_W} y1={y(v)} y2={y(v)} stroke="var(--grid)" vectorEffect="non-scaling-stroke" />
            ))}
            <line
              x1={0}
              x2={PLOT_W}
              y1={y(0.5)}
              y2={y(0.5)}
              stroke="var(--annotation)"
              strokeDasharray="4 4"
              vectorEffect="non-scaling-stroke"
            />
            <line
              x1={0}
              x2={PLOT_W}
              y1={y(RULE)}
              y2={y(RULE)}
              stroke="var(--border-strong)"
              strokeDasharray="2 4"
              vectorEffect="non-scaling-stroke"
            />
            {coins.map((c, i) => (
              <path
                key={i}
                d={path(c.rolling)}
                fill="none"
                stroke="var(--series-3)"
                strokeOpacity={i === coins.length - 1 ? 0.9 : 0.3}
                strokeWidth={i === coins.length - 1 ? 1.5 : 1}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <path d={modelPath} fill="none" stroke="var(--data-neutral)" strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
            <rect x={PLOT_W + 16} width={BAND_W} y={y(0.5 + HALF)} height={y(0.5 - HALF) - y(0.5 + HALF)} fill="var(--grid)" />
            <line
              x1={PLOT_W + 16}
              x2={W}
              y1={y(0.4981)}
              y2={y(0.4981)}
              stroke="var(--data-neutral)"
              strokeWidth={2.5}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {[0.3, 0.5, 0.7].map((v) => (
            <span
              key={v}
              aria-hidden
              className="absolute -left-1 -translate-x-full -translate-y-1/2 type-caption text-subtle tabular"
              style={{ top: `${(y(v) / H) * 100}%` }}
            >
              {v * 100}%
            </span>
          ))}
          <span aria-hidden className="absolute type-caption text-muted-foreground" style={{ top: `calc(${(y(RULE) / H) * 100}% - 1.5em)`, left: 8 }}>
            66%
          </span>
        </div>
        <div aria-hidden className="mt-2 ml-9 flex justify-between type-caption text-subtle tabular" style={{ marginRight: `${((BAND_W + 16) / W) * 100}%` }}>
          <span>{formatDate(accuracyRows[0].date, "month")}</span>
          <span>{formatDate(accuracyRows.at(-1)!.date, "month")}</span>
        </div>

        <ul aria-label="Legend" className="mt-4 flex flex-wrap gap-x-4 gap-y-1 type-caption">
          <li className="inline-flex items-center gap-2">
            <span aria-hidden className="h-0 w-4 border-t-[3px]" style={{ borderColor: "var(--data-neutral)" }} />
            The model
          </li>
          <li className="inline-flex items-center gap-2">
            <span aria-hidden className="h-0 w-4 border-t-2" style={{ borderColor: "var(--series-3)" }} />
            Your coins
          </li>
          <li className="inline-flex items-center gap-2">
            <span aria-hidden className="size-2" style={{ background: "var(--grid)" }} />
            Where 95% of fair coins finish over all 522 days
          </li>
        </ul>

        <figcaption className="mt-4 max-w-caption type-caption">
          <span className="font-semibold">Fig. 4. </span>
          The model’s rolling 60-day accuracy (heavy line) against coins you flip.
          <span className="mt-1 block text-muted-foreground">Coins are simulated in your browser.</span>
        </figcaption>
      </figure>
    </div>
  );
}
