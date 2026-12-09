import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

const MINUS = "−";

/** "-12.95%" -> "−12.95%" (real minus sign, plan §9.17). Leaves everything else alone. */
export function formatSigned(value: string): string {
  return value.replace(/^[-−–]/, MINUS);
}

function isNegative(value: ReactNode) {
  return typeof value === "string" && /^[-−–]/.test(value.trim());
}

/**
 * One headline figure: the number at 52px (40 mobile), Archivo wdth 62, tabular; the label
 * under it in caption, muted, max 18ch. A string value starting with "-" or "−" is set in --data-negative with a
 * real minus sign; pass `negative` to force it for a ReactNode value.
 * Semantics: <dt> label + <dd> value, shown value-first; every number in a row sits on the same top line.
 * Use inside <FactRow>.
 */
export function Figure({
  value,
  label,
  negative,
  className,
}: {
  value: ReactNode;
  label: ReactNode;
  negative?: boolean;
  className?: string;
}) {
  const neg = negative ?? isNegative(value);
  const shown = typeof value === "string" ? formatSigned(value) : value;
  return (
    <div className={cn("flex flex-col-reverse justify-end gap-2", className)}>
      <dt className="max-w-[18ch] type-caption text-muted-foreground">{label}</dt>
      <dd className={cn("type-figure", neg && "text-data-negative")}>{shown}</dd>
    </div>
  );
}

/**
 * Row of headline figures: 2×2 on mobile, one row on desktop, separated by 32px of space and no rules.
 * `<FactRow items={[{ value: "6.5M", label: "News stories, 2000–2023" }, { value: "-12.95%", label: "Strategy, vs +47.09% buy and hold" }]} />`
 */
export function FactRow({
  items,
  className,
}: {
  items: readonly { value: ReactNode; label: ReactNode; negative?: boolean }[];
  className?: string;
}) {
  return (
    <dl
      className={cn(
        "grid grid-cols-2 gap-8",
        items.length >= 4 ? "md:grid-cols-4" : items.length === 3 ? "md:grid-cols-3" : "",
        className
      )}
    >
      {items.map((item, i) => (
        <Figure key={i} value={item.value} label={item.label} negative={item.negative} />
      ))}
    </dl>
  );
}

/**
 * An emphasised figure inside running text: weight 600, tabular; negative in red with a real minus.
 * `…lost by <InlineFigure value="-12.95%" />…`
 */
export function InlineFigure({ value, negative }: { value: string; negative?: boolean }) {
  const neg = negative ?? isNegative(value);
  return <span className={cn("type-figure-sm", neg && "text-data-negative")}>{formatSigned(value)}</span>;
}
