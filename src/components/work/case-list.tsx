import Link from "next/link";

import { MetaLine } from "@/components/content/prose";
import { CASE_ITEMS, type CaseItem } from "./content";

/**
 * Case studies on the Work index (plan §5 "How lists of work are shown"): two rows on the paper, no box.
 * Desktop: the static holdout chart in columns 1–3, the text in columns 5–9, type and year right-aligned in 10–12.
 * Mobile: chart full width above the title; type and year under the title.
 * Titles are h3 (plan §5): the case rows rank above the tool rows, whose names are h4.
 */
export function CaseList() {
  return (
    <ul className="divide-y divide-border border-y border-border">
      {CASE_ITEMS.map((item) => (
        <CaseRow key={item.href} item={item} />
      ))}
    </ul>
  );
}

function CaseRow({ item }: { item: CaseItem }) {
  const end = `${item.type}, ${item.year}`;
  return (
    <li className="grid grid-cols-1 gap-x-6 gap-y-4 py-6 lg:grid-cols-12">
      {item.chart && (
        <div className="min-w-0 lg:col-span-3 lg:pt-1">
          <HoldoutChartSlot />
        </div>
      )}
      <div className="min-w-0 lg:col-span-5 lg:col-start-5">
        <h3 className="type-h3">
          <Link
            href={item.href}
            className="rounded-sm hover:text-primary hover:underline hover:decoration-1 hover:underline-offset-[0.2em]"
          >
            {item.title}
          </Link>
        </h3>
        <p className="mt-1 type-small text-muted-foreground lg:hidden">{end}</p>
        <p className="mt-2 type-lede">{item.question}</p>
        <p className="mt-2">{item.summary}</p>
        <MetaLine items={item.meta} className="mt-3" />
      </div>
      <p className="hidden pt-[0.45em] text-right type-small text-muted-foreground tabular lg:col-span-3 lg:col-start-10 lg:block">
        {end}
      </p>
    </li>
  );
}

/**
 * TODO(work): HoldoutMiniChart. Replace this slot with the chart engineer's component from
 * src/components/charts/holdout-mini.tsx once it lands (it did not exist when this page was ported).
 * Sized to the plan's 280px-wide mini chart; full width on mobile.
 */
function HoldoutChartSlot() {
  return <div aria-hidden="true" className="aspect-[2/1] w-full border-b border-l border-strong" />;
}
