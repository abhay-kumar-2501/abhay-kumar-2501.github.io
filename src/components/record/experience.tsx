import { ExternalLink, TextLink } from "@/components/content/links";

import { ENTRIES, type Entry, type Group, type Site } from "./data";

/**
 * Experience rows: the dates in columns 1 to 3, the entry in 5 to 11, a rule between them. Built here
 * rather than from Row because an entry has an aside, a holdout line and per-entry site links, and keeps its
 * anchor (other pages link to /experience#r-thon and the like).
 */

function SiteLink({ site }: { site: Site }) {
  return (
    <ExternalLink href={site.url} className="type-small">
      Website<span className="sr-only">: {site.name}</span>
    </ExternalLink>
  );
}

function EntryRow({ e }: { e: Entry }) {
  return (
    <li id={e.id} className="grid scroll-mt-6 grid-cols-1 gap-x-6 gap-y-2 py-6 lg:grid-cols-12">
      <div className="min-w-0 lg:col-span-3">
        <p className="tabular type-small text-foreground">{e.dates}</p>
      </div>
      <div className="relative min-w-0 lg:col-span-7 lg:col-start-5 lg:before:absolute lg:before:-inset-y-6 lg:before:-left-3 lg:before:w-px lg:before:bg-strong">
        <h3 className="type-h4">{e.role}</h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 text-muted-foreground">
          <span>{e.org}</span>
          {e.site && (
            <span data-print="hide" className="inline-flex">
              <SiteLink site={e.site} />
            </span>
          )}
        </p>

        {e.summary && <p className="mt-3 max-w-measure">{e.summary}</p>}

        {e.note && <p className="mt-3 max-w-measure type-small text-muted-foreground">{e.note}</p>}

        {e.link && (
          <p className="mt-3 type-small">
            <TextLink href={e.link.href}>{e.link.label}</TextLink>
          </p>
        )}
      </div>
    </li>
  );
}

/** One résumé section's entries, newest first (the order of ENTRIES). */
export function ExperienceList({ group }: { group: Group }) {
  return (
    <ol className="divide-y divide-border border-y border-border">
      {ENTRIES.filter((e) => e.group === group).map((e) => (
        <EntryRow key={e.id} e={e} />
      ))}
    </ol>
  );
}
