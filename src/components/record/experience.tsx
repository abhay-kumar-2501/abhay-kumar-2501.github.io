import { ExternalLink, TextLink } from "@/components/content/links";

import { ENTRIES, type Entry, type Site } from "./data";

/**
 * Experience ledger (plan §5 Record wireframe): date and category rail in columns 1–3, the entry in 5–11, the
 * holdout-line rule between them. Mirrors <Row line> from content/rows.tsx, built locally because Row takes no
 * `id` and each entry must keep its old anchor (other pages link to /record#r-thon …).
 */

function SiteLink({ site }: { site: Site }) {
  return (
    <ExternalLink href={site.url} className="type-small">
      Open site<span className="sr-only">: {site.name}</span>
    </ExternalLink>
  );
}

function EntryRow({ e }: { e: Entry }) {
  return (
    <li id={e.id} className="grid scroll-mt-6 grid-cols-1 gap-x-6 gap-y-2 py-6 lg:grid-cols-12">
      <div className="min-w-0 lg:col-span-3">
        <p className="tabular type-small font-medium text-foreground">{e.dates}</p>
        <p className="type-small text-muted-foreground">{e.category}</p>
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

        {e.bullets.length > 0 && (
          <ul className="mt-3 list-disc space-y-1.5 pl-5 marker:text-subtle">
            {e.bullets.map((b) => (
              <li key={b} className="max-w-measure pl-1">
                {b}
              </li>
            ))}
          </ul>
        )}

        {e.tools && (
          <ul className="mt-3 max-w-measure divide-y divide-border border-y border-border">
            {e.tools.map((t) => (
              <li key={t.tool} className="py-3">
                <span className="font-semibold">{t.name}</span>: {t.text}
              </li>
            ))}
          </ul>
        )}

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

export function ExperienceList() {
  return (
    <ol className="divide-y divide-border border-y border-border">
      {ENTRIES.map((e) => (
        <EntryRow key={e.id} e={e} />
      ))}
    </ol>
  );
}
