import { ExternalLink } from "@/components/content/links";
import { RowList, Row } from "@/components/content/rows";
import { formatPercent } from "@/lib/sentiment-format";

import { ENTRIES, type Entry, type Group } from "./data";

/**
 * Experience rows, on the same RowList/Row as Work and Home: the role as the title, the organisation under it
 * (small and muted, like the bylines), the summary, and the dates in the facts column from 1024px. Each row keeps
 * its anchor (other pages link to /experience#r-thon and the like).
 */

/** The organisation line; the organisation's own name links to its official page when it has one, once per entry. */
function OrgLine({ e }: { e: Entry }) {
  const at = e.site ? e.org.indexOf(e.site.name) : -1;
  return (
    <p className="-mt-1 type-small text-muted-foreground">
      {e.site && at >= 0 ? (
        <>
          {e.org.slice(0, at)}
          <ExternalLink href={e.site.url} tone="quiet">
            {e.site.name}
          </ExternalLink>
          {e.org.slice(at + e.site.name.length)}
        </>
      ) : (
        e.org
      )}
    </p>
  );
}

/** The summary; a signed percentage is red when negative ("Red = a negative number"). */
function Summary({ summary }: { summary: NonNullable<Entry["summary"]> }) {
  if (typeof summary === "string") return <p>{summary}</p>;
  return (
    <p>
      {summary.map((part, i) =>
        typeof part === "string" ? (
          part
        ) : (
          <span key={i} className={part.percent < 0 ? "tabular text-data-negative" : "tabular"}>
            {formatPercent(part.percent)}
          </span>
        )
      )}
    </p>
  );
}

/** One group's entries, newest first (the order of ENTRIES). */
export function ExperienceList({ group }: { group: Group }) {
  return (
    <RowList>
      {ENTRIES.filter((e) => e.group === group).map((e) => (
        <Row
          key={e.id}
          id={e.id}
          className="scroll-mt-6"
          title={e.role}
          end={e.dates}
          href={e.link?.href}
          hrefLabel={e.link?.label}
        >
          <OrgLine e={e} />
          {e.summary && <Summary summary={e.summary} />}
          {e.note && <p className="type-small text-muted-foreground">{e.note}</p>}
        </Row>
      ))}
    </RowList>
  );
}
