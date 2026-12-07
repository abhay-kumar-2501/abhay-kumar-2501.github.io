import { GithubLogo } from "@phosphor-icons/react/dist/ssr";

import { ExternalLink } from "@/components/content/links";
import { MetaLine } from "@/components/content/prose";
import { TryToolButton } from "@/components/site/live-window";
import { ToolGlyph } from "@/components/tools/tool-glyph";
import { toolById } from "@/lib/tools";
import { cn } from "@/lib/utils";
import { TOOL_ITEMS, type ToolItem } from "./content";

/**
 * The six tools, each listed once (plan §5). Definition-style rows: the static glyph sketch in columns 1–3 (the
 * term), and the definition in columns 5–9: name (h4), the one sentence, the "Under the hood" line, the stack as
 * plain text, then the action row. The tool type sits right-aligned in columns 10–12, like the case rows' type
 * and year. Mobile: one column, the glyph above the name, the actions stacked as full-width text buttons.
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
const actionLink =
  "inline-flex h-10 items-center px-1 type-small decoration-transparent hover:decoration-current sm:h-8";

function ToolRow({ item }: { item: ToolItem }) {
  const tool = toolById(item.id);
  if (!tool) return null;
  return (
    <li className="grid grid-cols-1 gap-x-6 gap-y-4 py-6 lg:grid-cols-12">
      <div className="min-w-0 text-foreground lg:col-span-3 lg:pt-1.5">
        <ToolGlyph toolId={item.id} className="max-w-full" />
      </div>
      <div className="min-w-0 lg:col-span-5 lg:col-start-5">
        <h3 className="type-h4">{tool.name}</h3>
        <p className="mt-1 type-small text-muted-foreground lg:hidden">{item.type}</p>
        <p className="mt-2">{item.sentence}</p>
        <p className="mt-2 text-muted-foreground">{item.detail}</p>
        <MetaLine items={item.stack} className="mt-3" />
        <div className="mt-3 -ml-1 flex flex-col items-stretch sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
          <TryToolButton toolId={item.id} className="h-10 justify-start sm:h-8" />
          <ExternalLink href={tool.open} className={actionLink}>
            Open site<span className="sr-only">: {tool.name}</span>
          </ExternalLink>
          {item.landing && (
            <ExternalLink href={item.landing} className={actionLink}>
              Landing page<span className="sr-only">: {tool.name}</span>
            </ExternalLink>
          )}
          {item.source && (
            <ExternalLink
              href={item.source}
              icon={<GithubLogo aria-hidden className="mr-1.5 size-4" />}
              className={cn(actionLink, "gap-0")}
            >
              Source<span className="sr-only">: {tool.name}</span>
            </ExternalLink>
          )}
        </div>
        {item.slowStart && (
          <p className="mt-1 type-caption text-muted-foreground">First load can take a minute.</p>
        )}
      </div>
      <p className="hidden pt-[0.3em] text-right type-small text-muted-foreground lg:col-span-3 lg:col-start-10 lg:block">
        {item.type}
      </p>
    </li>
  );
}
