import { MetaLine } from "@/components/content/prose";
import { Row, RowList } from "@/components/content/rows";
import { CASE_ITEMS } from "./content";

/**
 * The two case studies as plain rows, used on Home and Work: the title (a link), role and dates at the right from
 * 1024px (under the title below that), the question and summary, the methods line.
 */
export function CaseList() {
  return (
    <RowList>
      {CASE_ITEMS.map((item) => (
        <Row key={item.href} title={item.title} href={item.href} end={item.when} meta={<MetaLine items={item.meta} />}>
          <p>
            {item.question} {item.summary}
          </p>
        </Row>
      ))}
    </RowList>
  );
}
