import { Row, RowList, TitleWithYear } from "@/components/content/rows";
import { toolById } from "@/lib/tools";
import { TOOL_ITEMS, type ToolItem } from "./content";
import { ToolLinks } from "./tool-links";

/**
 * The seven tools, each listed once, as rows: the name and year, the registry sentence with its detail, then its links
 * (ToolLinks). From 1024px the kind of tool sits in the facts column at the right, with the meta line (stack and load
 * note) under it; below that the meta line follows the text.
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

function ToolRow({ item }: { item: ToolItem }) {
  const tool = toolById(item.id);
  if (!tool) return null;
  const meta = item.stack.join(", ") + (item.note ? `. ${item.note}` : "");
  return (
    <Row
      title={<TitleWithYear title={tool.name} year={tool.year} />}
      end={item.type}
      meta={meta}
      actions={<ToolLinks tool={tool} source={item.source} />}
    >
      <p>
        {tool.sentence} {item.detail}
      </p>
    </Row>
  );
}
