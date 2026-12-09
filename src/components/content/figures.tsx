import type { ReactNode } from "react";

import { MINUS } from "@/lib/sentiment";
import { cn } from "@/lib/utils";

/** "-12.95%" -> "−12.95%" (real minus sign U+2212, the only dash allowed in visible text). Leaves everything else alone. */
export function formatSigned(value: string): string {
  return value.replace(/^[-\u2212\u2013]/, MINUS);
}

function isNegative(value: ReactNode) {
  return typeof value === "string" && /^[-\u2212\u2013]/.test(value.trim());
}

/**
 * One headline figure: the number in type-figure (h1 size, narrow, 600, tabular); the label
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
 * Row of headline figures: 2x2 on mobile, one row on desktop, separated by 32px of space and no rules.
 * `<FactRow items={[{ value: "6.5M", label: "News stories, 2000 to 2023" }, { value: "-12.95%", label: "Strategy, vs +47.09% for buy and hold" }]} />`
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
