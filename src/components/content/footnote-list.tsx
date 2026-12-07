import type { ReactNode } from "react";
import { ArrowUp } from "@phosphor-icons/react/dist/ssr";

import { fnId, fnRefId } from "@/components/content/footnote-ids";
import { cn } from "@/lib/utils";

/**
 * Notes list (plan §5–6): caption size, hanging numerals in subtle, each with a "Back to text" link (ArrowUp
 * 14px) to its marker. Numbers come from the list order (1-based) unless `n` is given.
 * `<FootnoteList notes={[{ n: 1, note: "Total return, dividends reinvested." }]} />`
 */
export function FootnoteList({
  notes,
  prefix,
  className,
}: {
  notes: readonly { n?: number; note: ReactNode }[];
  prefix?: string;
  className?: string;
}) {
  return (
    <ol className={cn("flex max-w-caption flex-col gap-3 type-caption", className)}>
      {notes.map((item, i) => {
        const n = item.n ?? i + 1;
        return (
          <li key={n} id={fnId(n, prefix)} tabIndex={-1} className="grid outline-none grid-cols-[2ch_minmax(0,1fr)] gap-x-2">
            <span className="text-right text-subtle tabular">{n}</span>
            <div>
              {item.note}{" "}
              <a
                href={`#${fnRefId(n, prefix)}`}
                className="nav-link inline-flex items-center gap-1 rounded-sm whitespace-nowrap"
              >
                <ArrowUp aria-hidden className="size-3.5" />
                Back to text
              </a>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
