import type { ReactNode } from "react";

import { MetaLine } from "@/components/content/prose";
import { Row, RowList } from "@/components/content/rows";
import { CASE_ITEMS, type CaseItem } from "./content";

/**
 * The research, two case studies, as rows set like a citation, used on Home and Work: the title (a link), the
 * byline (authors or role, setting, dates), the summary, the methods line, then Row's "Read the case study" link.
 * `summary` (Home only) replaces a row's summary paragraph: Home holds back the holdout figures until the visitor has
 * made or skipped "Make the call" just above.
 */
export function CaseList({ summary }: { summary?: (item: CaseItem) => ReactNode } = {}) {
  return (
    <RowList>
      {CASE_ITEMS.map((item) => (
        <Row key={item.href} title={item.title} href={item.href} byline={item.byline} meta={<MetaLine items={item.meta} />}>
          {summary ? summary(item) : <p>{item.summary}</p>}
        </Row>
      ))}
    </RowList>
  );
}
