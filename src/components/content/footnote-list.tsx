import type { ReactNode } from "react";

import { fnId, fnRefId } from "@/components/content/footnote-ids";
import { cn } from "@/lib/utils";

/**
 * Notes list: caption size, max-w-caption, hanging numerals. Each numeral is the link back to its marker in the text
 * (named "Back to text, note N"), so there is no repeated visible "Back to text". Numbers come from the list
 * order (1-based) unless `n` is given. Pass `noBackLinks` for notes that have no marker in the text.
 * `<FootnoteList notes={[{ n: 1, note: "Total return, dividends reinvested." }]} />`
 */
export function FootnoteList({
  notes,
  prefix,
  noBackLinks = false,
  className,
}: {
  notes: readonly { n?: number; note: ReactNode }[];
  prefix?: string;
  noBackLinks?: boolean;
  className?: string;
}) {
  return (
    <ol className={cn("flex max-w-caption flex-col gap-3 type-caption", className)}>
      {notes.map((item, i) => {
        const n = item.n ?? i + 1;
        return (
          <li key={n} id={fnId(n, prefix)} tabIndex={-1} className="grid grid-cols-[3ch_minmax(0,1fr)] gap-x-2">
            {noBackLinks ? (
              <span className="text-right text-subtle tabular">{n}</span>
            ) : (
              <a
                href={`#${fnRefId(n, prefix)}`}
                aria-label={`Back to text, note ${n}`}
                className="nav-link justify-self-end rounded-sm px-0.5 text-right tabular underline decoration-1 decoration-border hover:decoration-primary"
              >
                {n}
              </a>
            )}
            <div>{item.note}</div>
          </li>
        );
      })}
    </ol>
  );
}
