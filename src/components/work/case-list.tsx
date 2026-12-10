import type { ReactNode } from "react";

import { MetaLine } from "@/components/content/prose";
import { Row, RowList } from "@/components/content/rows";
import { CASE_ITEMS, type CaseItem } from "./content";

/**
 * The two case studies as plain rows, used on Home and Work: the title (a link), the summary, then Row's "Read the case study" link. From
 * 1024px the role and dates and the methods line sit in the facts column at the right; below that the dates sit
 * under the title and the methods line follows the summary.
 * `summary` (Home only) replaces a row's summary paragraph: Home holds back the holdout figures until the visitor has
 * made or skipped "Make the call" just above.
 */
export function CaseList({ summary }: { summary?: (item: CaseItem) => ReactNode } = {}) {
  return (
    <RowList>
      {CASE_ITEMS.map((item) => (
        <Row key={item.href} title={item.title} href={item.href} end={item.when} meta={<MetaLine items={item.meta} />}>
          {summary ? summary(item) : <p>{item.summary}</p>}
        </Row>
      ))}
    </RowList>
  );
}
