import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type Definition = { label: ReactNode; value: ReactNode };

/**
 * Label/value list (plan §4 rule 8, §5): labels small 500 muted, values body ink. On desktop each pair sits on
 * a 160px label column; `columns={2}` puts the pairs in two columns (case-study Role/Team/Course | Timeline/Tools).
 * On mobile labels sit above their values.
 * `<DefinitionList columns={2} items={[{ label: "Role", value: "Co-author, group of two" }, …]} />`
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
    <dl className={cn("grid gap-x-12 gap-y-4", columns === 2 && "lg:grid-cols-2", className)}>
      {items.map((item, i) => (
        <div key={i} className="grid gap-1 sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-6">
          <dt className="type-small text-muted-foreground sm:pt-[0.15em]">{item.label}</dt>
          <dd className="min-w-0">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
