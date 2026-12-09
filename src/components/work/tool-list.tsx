import { ExternalLink } from "@/components/content/links";
import { MetaLine } from "@/components/content/prose";
import { TryToolButton } from "@/components/site/live-window";
import { toolById } from "@/lib/tools";
import { TOOL_ITEMS, type ToolItem } from "./content";

/**
 * The six tools, each listed once, as plain text rows on one left edge (design audit direction 5): name, what kind
 * of tool, the one sentence, the "Under the hood" line, the stack, then the actions ("Try it here" opens the live
 * window; the rest are external links).
 */
export function ToolList() {
  return (
    <ul className="divide-y divide-border border-y border-border">
      {TOOL_ITEMS.map((item) => (
        <ToolRow key={item.id} item={item} />
      ))}
    </ul>
  );
}

/** Text-button look for the external links in the action row, matching the ghost "Try it here" button. */
const actionLink = "inline-flex h-10 items-center px-1 type-small sm:h-8";

function ToolRow({ item }: { item: ToolItem }) {
  const tool = toolById(item.id);
  if (!tool) return null;
  return (
    <li className="py-6">
      <div className="max-w-measure">
        <h3>{tool.name}</h3>
        <p className="mt-1 type-small text-muted-foreground">{item.type}</p>
        <p className="mt-3">{item.sentence}</p>
        <p className="mt-2 text-muted-foreground">{item.detail}</p>
        <MetaLine items={item.stack} className="mt-3" />
        <div className="mt-3 -ml-1 flex flex-wrap items-center gap-x-4">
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
        {item.slowStart && <p className="mt-1 type-caption text-muted-foreground">First load can take a minute.</p>}
      </div>
    </li>
  );
}
