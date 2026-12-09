import Link from "next/link";

import { MetaLine } from "@/components/content/prose";
import { CASE_ITEMS, type CaseItem } from "./content";

/**
 * The two case studies as a plain list (design audit direction 5, the Bana/Clerici format), used on Home and Work:
 * title, role and dates, the question, the summary, the methods line. One left edge, no chart, no box.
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
  return (
    <li className="py-6">
      <div className="max-w-measure">
      <h3>
        <Link
          href={item.href}
          className="rounded-sm hover:text-primary hover:underline hover:decoration-1 hover:underline-offset-[0.2em]"
        >
          {item.title}
        </Link>
      </h3>
      <p className="mt-1 type-small text-muted-foreground tabular">{item.when}</p>
      <p className="mt-3">{item.question}</p>
      <p className="mt-1">{item.summary}</p>
      <MetaLine items={item.meta} className="mt-3" />
      </div>
    </li>
  );
}
