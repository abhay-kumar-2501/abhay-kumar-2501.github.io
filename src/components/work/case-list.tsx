import type { ReactNode } from "react";

import { MetaLine } from "@/components/content/prose";
import { Row, RowList } from "@/components/content/rows";
import { CASE_ITEMS, type CaseItem } from "./content";

/** A negative figure as the summaries write it: the real minus sign, digits, optional decimals and percent. */
const NEGATIVE_RE = /−\d[\d,]*(?:\.\d+)?%?/g;

/** Summary text with every negative figure in red (`text-data-negative`), as on the case pages and in the strategy guess. */
function withNegatives(text: string): ReactNode {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(NEGATIVE_RE)) {
    const at = m.index ?? 0;
    if (at > last) parts.push(text.slice(last, at));
    parts.push(
      <span key={at} className="text-data-negative tabular">
        {m[0]}
      </span>
    );
    last = at + m[0].length;
  }
  if (parts.length === 0) return text;
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

/**
 * The research, two case studies, as rows set like a citation, used on Home and Work: the title (a link), the
 * byline (authors or role), the summary, the methods line, then Row's "Read the case study" link. From 1024px the
 * dates (ink) and the setting (muted) sit in the facts column, on the tool rows' columns; below that they follow the
 * byline as one line ("Class project, Data Science for Finance, Jan to May 2026").
 * `summary` (Home only) replaces a row's summary paragraph and gets the default one to reuse: Home holds back the
 * holdout figures until the visitor has made or skipped the strategy guess just above.
 */
export function CaseList({ summary }: { summary?: (item: CaseItem, standard: ReactNode) => ReactNode } = {}) {
  return (
    <RowList>
      {CASE_ITEMS.map((item) => {
        const standard = <p>{withNegatives(item.summary)}</p>;
        return (
          <Row
            key={item.href}
            title={item.title}
            href={item.href}
            byline={item.byline}
            end={
              <>
                <span className="lg:hidden">
                  {item.setting}, <span className="whitespace-nowrap">{item.dates}</span>
                </span>
                <span className="hidden whitespace-nowrap tabular lg:inline">{item.dates}</span>
                <span className="mt-1 hidden text-muted-foreground lg:block">{item.setting}</span>
              </>
            }
            meta={<MetaLine items={item.meta} />}
            metaUnderText
          >
            {summary ? summary(item, standard) : standard}
          </Row>
        );
      })}
    </RowList>
  );
}
