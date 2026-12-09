import { ExternalLink } from "@/components/content/links";
import { Row, RowList } from "@/components/content/rows";
import { TryToolButton } from "@/components/site/live-window";
import { toolById } from "@/lib/tools";
import { TOOL_ITEMS, type ToolItem } from "./content";

/**
 * The six tools, each listed once, as rows of at most four lines: the name (with the kind of tool at the right from
 * 1024px), the description and one concrete fact (at most three lines), a meta line (stack and load note), then the actions ("Try it
 * here" opens the live window; the rest are external links).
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

/** Text-button look for the external links in the action row, matching the ghost "Try it here" button. */
const actionLink = "inline-flex h-10 items-center px-1 sm:h-8";

function ToolRow({ item }: { item: ToolItem }) {
  const tool = toolById(item.id);
  if (!tool) return null;
  const meta = item.stack.join(", ") + (item.note ? `. ${item.note}` : "");
  return (
    <Row
      title={tool.name}
      end={item.type}
      meta={meta}
      actions={
        <div className="-ml-1 flex flex-wrap items-center gap-x-4">
          <TryToolButton toolId={item.id} className="h-10 sm:h-8" />
          <ExternalLink href={tool.open} className={actionLink}>
            Open site<span className="sr-only">: {tool.name}</span>
          </ExternalLink>
          {item.landing && (
            <ExternalLink href={item.landing} className={actionLink}>
              Landing page<span className="sr-only">: {tool.name}</span>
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
        {item.description} {item.detail}
      </p>
    </Row>
  );
}
