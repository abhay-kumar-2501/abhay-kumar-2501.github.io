import { ExternalLink } from "@/components/content/links";
import { Row, RowList, TitleWithYear } from "@/components/content/rows";
import { toolById } from "@/lib/tools";
import { TOOL_ITEMS, type ToolItem } from "./content";

/**
 * The six tools, each listed once, as rows: the name and year, the registry sentence with its detail, then the actions (external
 * links: Open site, then Landing page and Source code where they exist). From 1024px the kind of tool sits in the
 * facts column at the right, with the meta line (stack and load note) under it; below that the meta line follows the text.
 */
export function ToolList() {
  return (
    <RowList>
      {TOOL_ITEMS.map((item) => (
        <ToolRow key={item.id} item={item} />
      ))}
    </RowList>
  );
}

/** Text-button look for the external links in the action row (a 40px target on a phone). */
const actionLink = "inline-flex h-10 items-center px-1 sm:h-8";

function ToolRow({ item }: { item: ToolItem }) {
  const tool = toolById(item.id);
  if (!tool) return null;
  const meta = item.stack.join(", ") + (item.note ? `. ${item.note}` : "");
  return (
    <Row
      title={<TitleWithYear title={tool.name} year={tool.year} />}
      end={item.type}
      meta={meta}
      actions={
        <div className="-ml-1 flex flex-wrap items-center gap-x-4">
          <ExternalLink href={tool.open} className={actionLink}>
            Open site<span className="sr-only">: {tool.name}</span>
          </ExternalLink>
          {item.landing && (
            <ExternalLink href={item.landing} className={actionLink}>
              Project overview<span className="sr-only">: {tool.name}</span>
            </ExternalLink>
          )}
          {item.source && (
            <ExternalLink href={item.source} className={actionLink}>
              Source code<span className="sr-only">: {tool.name}</span>
            </ExternalLink>
          )}
        </div>
      }
    >
      <p>
        {tool.sentence} {item.detail}
      </p>
    </Row>
  );
}
