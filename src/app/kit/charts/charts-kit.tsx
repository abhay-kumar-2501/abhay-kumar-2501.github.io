"use client";

import { HoldoutMiniChart } from "@/components/charts/holdout-mini";
import { ReplayLine, type ReplayPanel } from "@/components/charts/replay-line";
import { GrowthFigure } from "@/components/sentiment/growth-figure";
import { formatPercent, growthToPercent, holdoutRows } from "@/lib/sentiment";

import { LivelineFindings } from "./findings";
import { MarketDemo } from "./market-demo";

const pct0 = (v: number) => formatPercent(v / 100, 0);

const holdoutPanel: ReplayPanel = {
  id: "growth",
  height: 300,
  ariaLabel: "Growth of $1 over the holdout, buy and hold against the sentiment strategy",
  formatValue: pct0,
  referenceLine: { value: 0 },
  series: [
    { id: "bh", label: "Buy & hold", color: "--series-1", points: holdoutRows.map((r) => ({ date: r.date, value: growthToPercent(r.buyHold) })) },
    { id: "st", label: "Strategy", color: "--series-2", points: holdoutRows.map((r) => ({ date: r.date, value: growthToPercent(r.strategy) })) },
  ],
};

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-border pt-8">
      <div>
        <h2 className="type-h3">{title}</h2>
        {note ? <p className="type-small text-muted-foreground">{note}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function ChartsKit() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-12 py-8">
      <div>
        <h1 className="type-h2">Charts kit</h1>
        <p className="type-body text-muted-foreground">
          Temporary page: every chart component with real data. Not linked, not indexed.
        </p>
      </div>

      <Section title="Fig. 1: GrowthFigure" note="src/components/sentiment/growth-figure.tsx (Liveline via ReplayLine)">
        <GrowthFigure />
      </Section>

      <Section title="HoldoutMiniChart" note="src/components/charts/holdout-mini.tsx (static SVG, server-rendered)">
        <div className="grid gap-8 sm:grid-cols-2">
          <HoldoutMiniChart />
          <HoldoutMiniChart height={90} showKey={false} />
        </div>
      </Section>

      <Section
        title="LivePriceChart"
        note="src/components/agents/live-price-chart.tsx, fed by a kit-only demo driver. Illustrative toy model, not experiment data."
      >
        <MarketDemo />
      </Section>

      <Section
        title="ReplayLine on its own"
        note="src/components/charts/replay-line.tsx: the holdout, 7 s replay, then held. Focus the plot and use the arrow keys to read rows."
      >
        <ReplayLine panels={[holdoutPanel]} formatReadout={(v) => formatPercent(v / 100)} />
      </Section>

      <Section title="Liveline findings">
        <LivelineFindings />
      </Section>
    </div>
  );
}
