import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type Definition = { label: ReactNode; value: ReactNode };

/**
 * Label/value list (not the FactTable: a 2px ink head rule, no double rule): labels small muted, values body ink,
 * hairline rules between pairs (fading at the right end). From 640px each pair sits on a 9rem label column; below it the label sits
 * above its value. `columns={2}` puts the pairs in two columns (case-study Role/Team/Course and Timeline/Tools).
 * `<DefinitionList columns={2} items={[{ label: "Role", value: "Co-author, group of two" }, ...]} />`
 */
export function DefinitionList({
  items,
  columns = 1,
  className,
}: {
  items: readonly Definition[];
  columns?: 1 | 2;
  className?: string;
}) {
  return (
    <dl className={cn("grid rule-t gap-x-12 [--rule-color:var(--rule-head-color)] [--rule-width:var(--rule-head-width)]", columns === 2 && "lg:grid-cols-2", className)}>
      {items.map((item, i) => (
        <div key={i} className="grid rule-b items-baseline gap-1 py-3 [--rule-color:var(--border)] [--rule-width:1px] sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-6">
          <dt className="type-small text-muted-foreground">{item.label}</dt>
          <dd className="min-w-0 max-w-measure">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
