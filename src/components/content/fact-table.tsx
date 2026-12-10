import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type FactRow = {
  label: ReactNode;
  value: ReactNode;
  /** A figure (the GPA): set at weight 600. */
  figure?: boolean;
  /** Rendered under the value (e.g. <CopyEmailButton />). */
  action?: ReactNode;
};

/**
 * The home hero's ruled statement of first-glance facts: label in the first column, value (left-aligned) in the second, a 2px ink head rule (--rule-head-*), hairline
 * rules between rows and an accountant's double rule under the last row. The rules are CSS borders on
 * pseudo-elements (`rule-t` / `rule-b` in globals.css) that fade out over the last 3rem on the right, where they
 * run into space. No background, radius or shadow. Used once, on Home, where it fills the hero's right column and its rows share the spare height (`lg:grid lg:flex-1 [&>div]:content-center`).
 * `<FactTable rows={[{ label: "GPA", value: "3.99 of 4.00", figure: true }, { label: "Email", value: <a ...>, action: <CopyEmailButton /> }]} />`
 */
export function FactTable({ rows, className }: { rows: readonly FactRow[]; className?: string }) {
  return (
    <dl className={cn("rule-t [--rule-color:var(--rule-head-color)] [--rule-width:var(--rule-head-width)] [--rule-fade:3rem]", className)}>
      {rows.map((row, i) => (
        <div
          key={i}
          className={cn(
            "grid rule-b items-baseline grid-cols-[6.5rem_minmax(0,1fr)] gap-x-4 py-2 [--rule-fade:3rem] max-[22.5rem]:grid-cols-[6rem_minmax(0,1fr)] sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:py-3 lg:py-2",
            i === rows.length - 1
              ? "pb-3 [--rule-color:var(--border-strong)] [--rule-style:double] [--rule-width:3px] sm:pb-4 lg:pb-2"
              : "[--rule-color:var(--border)] [--rule-width:1px]"
          )}
        >
          <dt className="type-small text-muted-foreground">{row.label}</dt>
          <dd className="type-small min-w-0 [text-wrap:balance]">
            <span className={cn(row.figure && "font-semibold")}>{row.value}</span>
            {row.action && <div className="mt-1">{row.action}</div>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
