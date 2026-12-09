import type { ReactNode } from "react";

import { IllustrativeBadge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type LegendItem = {
  label: ReactNode;
  /** A CSS colour, normally a token: "var(--series-2)". */
  color: string;
  /** line = 16×2 swatch (default), dashed = 16×2 dashed (reference / split), square = 8px (bars). */
  kind?: "line" | "dashed" | "square";
};

/** One legend swatch + label, caption size, ink. */
export function LegendSwatch({ label, color, kind = "line" }: LegendItem) {
  return (
    <span className="inline-flex items-center gap-2 type-caption text-foreground">
      {kind === "square" ? (
        <span aria-hidden className="size-2 shrink-0" style={{ background: color }} />
      ) : (
        <span
          aria-hidden
          className="h-0 w-4 shrink-0 border-t-2"
          style={{ borderColor: color, borderTopStyle: kind === "dashed" ? "dashed" : "solid" }}
        />
      )}
      {label}
    </span>
  );
}

/** Inline legend: wraps, items in visual stacking order. */
export function Legend({ items, className }: { items: readonly LegendItem[]; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-4 gap-y-1", className)} aria-label="Legend">
      {items.map((item, i) => (
        <li key={i} className="flex">
          <LegendSwatch {...item} />
        </li>
      ))}
    </ul>
  );
}

/**
 * The frame every chart sits in:
 *   header: title (h3 by default, `titleAs` to change the level) + optional "Illustrative" badge; legend right-aligned on desktop, under the title on mobile
 *   plot:   your chart (no background, border or radius here; axes are the chart's job, 1px border-strong)
 *   caption: "Fig. N." in 600 + the sentence; source in muted on its own line. Captions wrap at 60ch.
 * 48px above and below. Figures are 0-radius, shadowless, on the page ground.
 *
 * `<FigureFrame number={1} title="Growth of $1, validation then holdout"
 *    legend={[{ label: "Buy and hold", color: "var(--series-1)" }, { label: "Strategy", color: "var(--series-2)" }]}
 *    caption="The strategy trails from the first month of the holdout." source="Source: our backtest, 2016–2026.">
 *    <MyChart />
 *  </FigureFrame>`
 */
export function FigureFrame({
  title,
  number,
  illustrative = false,
  legend,
  caption,
  source,
  controls,
  id,
  titleAs: Title = "h3",
  className,
  children,
}: {
  title: ReactNode;
  /** Heading level of the title, so the page keeps its outline (h2 when the figure is a section's first
   *  heading). The size is always type-h3. */
  titleAs?: "h2" | "h3" | "h4" | "p";
  /** Only where the text cross-references figures (the sentiment case). */
  number?: number;
  illustrative?: boolean;
  legend?: readonly LegendItem[] | ReactNode;
  caption?: ReactNode;
  source?: ReactNode;
  /** Optional controls row between header and plot (segmented control, toggle chips). */
  controls?: ReactNode;
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  const legendNode = Array.isArray(legend) ? <Legend items={legend as LegendItem[]} /> : (legend as ReactNode);
  return (
    <figure id={id} className={cn("my-12", className)}>
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-8">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Title className="type-h3">{title}</Title>
          {illustrative && <IllustrativeBadge />}
        </div>
        {legendNode && <div className="md:shrink-0 md:pb-1 [&_ul]:md:justify-end">{legendNode}</div>}
      </header>
      {controls && <div className="mt-4">{controls}</div>}
      <div className="mt-6">{children}</div>
      {(caption || source || number !== undefined) && (
        <figcaption className="mt-4 max-w-caption type-caption">
          {number !== undefined && <span className="font-semibold">Fig. {number}. </span>}
          {caption}
          {source && <span className="mt-1 block text-muted-foreground">{source}</span>}
        </figcaption>
      )}
    </figure>
  );
}
