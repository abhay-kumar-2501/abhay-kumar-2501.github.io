import { TextLink } from "@/components/content/links";
import { Row, RowList } from "@/components/content/rows";
import { PAGES } from "@/lib/site";
import { ALSO_ITEMS } from "./content";

/** "Other experience": plain rows. Title and one sentence; a link to the Experience entry where there is one. */
export function AlsoList() {
  return (
    <RowList>
      {ALSO_ITEMS.map((item) => (
        <Row
          key={item.title}
          title={item.title}
          actions={
            item.anchor && (
              <TextLink href={`${PAGES.record.href}#${item.anchor}`}>
                See it in Experience<span className="sr-only">: {item.title}</span>
              </TextLink>
            )
          }
        >
          <p>{item.sentence}</p>
        </Row>
      ))}
    </RowList>
  );
}
