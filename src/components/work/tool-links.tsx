import { ExternalLink, TextLink } from "@/components/content/links";
import { WAKE_NOTE, type Tool } from "@/lib/tools";

/** Text-button look for the links in the row (a 40px target on a phone). */
const actionLink = "inline-flex h-10 items-center px-1 sm:h-8";

type Lead = { href: string; label: string };

/**
 * A tool's links, the only place the site links to one. Most tools: "Open site", then "Source code". A tool whose app
 * sleeps (`fallback` in @/lib/tools): the page that always loads, then "Open the live app", "Source code", and under
 * them WAKE_NOTE. `lead` replaces the first link where the fallback is the page you are already on.
 * scripts/postbuild.mjs reads the two data attributes: a link to a sleeping app outside such a group, first in it, or
 * without the note fails the build. Keep <div> out of the group, which that check reads up to its first </div>.
 */
export function ToolLinks({ tool, source, lead = tool.fallback }: { tool: Tool; source?: string; lead?: Lead }) {
  const name = <span className="sr-only">: {tool.name}</span>;
  return (
    <div data-tool-links className="type-small">
      <p className="-ml-1 flex flex-wrap items-center gap-x-4">
        {lead &&
          (lead.href.startsWith("/") ? (
            <TextLink href={lead.href} className={actionLink}>
              {lead.label}
              {name}
            </TextLink>
          ) : (
            <ExternalLink href={lead.href} className={actionLink}>
              {lead.label}
              {name}
            </ExternalLink>
          ))}
        <ExternalLink href={tool.open} className={actionLink}>
          {tool.fallback ? "Open the live app" : "Open site"}
          {name}
        </ExternalLink>
        {source && (
          <ExternalLink href={source} className={actionLink}>
            Source code
            {name}
          </ExternalLink>
        )}
      </p>
      {tool.fallback && (
        <p data-wake-note className="mt-1 max-w-measure text-muted-foreground">
          {WAKE_NOTE}
        </p>
      )}
    </div>
  );
}
