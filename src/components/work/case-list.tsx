import { MetaLine } from "@/components/content/prose";
import { Row, RowList } from "@/components/content/rows";
import { CASE_ITEMS } from "./content";

/**
 * The two case studies as plain rows, used on Home and Work: the title (a link), the summary, then Row's "Read the case study" link. From
 * 1024px the role and dates and the methods line sit in the facts column at the right; below that the dates sit
 * under the title and the methods line follows the summary.
 */
export function CaseList() {
  return (
    <RowList>
      {CASE_ITEMS.map((item) => (
        <Row key={item.href} title={item.title} href={item.href} end={item.when} meta={<MetaLine items={item.meta} />}>
          <p>{item.summary}</p>
        </Row>
      ))}
    </RowList>
  );
}
