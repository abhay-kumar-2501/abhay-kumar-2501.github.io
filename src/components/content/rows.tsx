import type { ReactNode } from "react";
import Link from "next/link";

import { cn } from "@/lib/utils";

/**
 * Bordered list of rows (plan §5): no boxes, a 1px decorative rule between rows, 24px above and below each row.
 * `<RowList><Row … /><Row … /></RowList>`
 */
export function RowList({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={cn("divide-y divide-border border-y border-border", className)}>{children}</ul>;
}

/**
 * One row. Title is h4 size (never h2). Optional pieces:
 * - `aside`: left column (columns 1–3 on desktop): a date line, a category, a mini chart, a glyph.
 *   With `line` the holdout rule separates aside and body (Record experience).
 * - `end`: right-aligned column (columns 10–12): type and year. Moves under the title on mobile.
 * - `meta`: comma-joined metadata under the description (use <MetaLine> or a string).
 * - `href`: makes the title a link (internal).
 * `<Row title="Reading the News" href="/work/sentiment" aside={<MiniChart />} end="Quantitative research, 2026"
 *    meta="Python, Elastic Net, holdout test">Does news sentiment predict the S&P 500?</Row>`
 */
export function Row({
  title,
  href,
  aside,
  end,
  meta,
  line = false,
  headingLevel = 3,
  children,
  className,
}: {
  title: ReactNode;
  href?: string;
  aside?: ReactNode;
  end?: ReactNode;
  meta?: ReactNode;
  line?: boolean;
  /** Document outline level for the title; the size stays h4. */
  headingLevel?: 2 | 3 | 4;
  children?: ReactNode;
  className?: string;
}) {
  const H = `h${headingLevel}` as "h2" | "h3" | "h4";
  return (
    <li className={cn("grid grid-cols-1 gap-x-6 gap-y-3 py-6 lg:grid-cols-12", className)}>
      {aside && <div className="min-w-0 lg:col-span-3">{aside}</div>}
      <div
        className={cn(
          "relative min-w-0",
          aside ? "lg:col-start-5" : "lg:col-start-1",
          aside ? (end ? "lg:col-span-5" : "lg:col-span-7") : end ? "lg:col-span-9" : "lg:col-span-8",
          line && aside && "lg:before:absolute lg:before:-inset-y-6 lg:before:-left-3 lg:before:w-px lg:before:bg-strong"
        )}
      >
        <H className="type-h4">
          {href ? (
            <Link href={href} className="rounded-sm hover:text-primary hover:underline hover:decoration-1 hover:underline-offset-[0.2em]">
              {title}
            </Link>
          ) : (
            title
          )}
        </H>
        {end && <div className="mt-1 type-small text-muted-foreground lg:hidden">{end}</div>}
        {children && <div className="mt-2 [&>*+*]:mt-2">{children}</div>}
        {meta && <div className="mt-3 type-small text-muted-foreground">{meta}</div>}
      </div>
      {end && (
        <div className="hidden pt-[0.2em] text-right type-small text-muted-foreground lg:col-span-3 lg:col-start-10 lg:block">
          {end}
        </div>
      )}
    </li>
  );
}
