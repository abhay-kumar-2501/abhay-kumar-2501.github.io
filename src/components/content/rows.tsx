import type { ReactNode } from "react";
import Link from "next/link";

import { keepRangesTogether } from "@/components/content/prose";
import { cn } from "@/lib/utils";

/**
 * Ruled list of rows: no boxes, a hairline above the first row and under every row (fading out at the right
 * end, `rule-t`/`rule-b`), 24px above and below each row.
 * `<RowList><Row ... /><Row ... /></RowList>`
 */
export function RowList({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={cn("rule-t", className)}>{children}</ul>;
}

/**
 * One row. Title is h4 size (never h2). Optional pieces:
 * - `aside`: left column (columns 1 to 3 on desktop): a date line or a category. With `line` the holdout rule
 *   separates aside and body (Experience page).
 * - `end`: right-aligned column (columns 9 to 12, wide enough that a role and a date range sit on one line): type and dates (ranges never break). Under the title on mobile.
 * - `meta`: comma-joined metadata under the description (use <MetaLine> or a string).
 * - `actions`: a row of text links or ghost buttons under everything ("Open site", "Source code").
 * - `href`: makes the title an internal link. `id`: anchor for the row (other pages link to it).
 * `<Row title="Reading the News" href="/work/sentiment" end="Quantitative research, Jan to May 2026"
 *    meta="Python, Elastic Net, holdout test">Does news sentiment predict the S&P 500?</Row>`
 */
export function Row({
  title,
  href,
  aside,
  end,
  meta,
  actions,
  line = false,
  headingLevel = 3,
  id,
  children,
  className,
}: {
  title: ReactNode;
  href?: string;
  aside?: ReactNode;
  end?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  line?: boolean;
  /** Document outline level for the title; the size stays h4. */
  headingLevel?: 2 | 3 | 4;
  id?: string;
  children?: ReactNode;
  className?: string;
}) {
  const H = `h${headingLevel}` as "h2" | "h3" | "h4";
  const endNode = keepRangesTogether(end);
  return (
    <li id={id} className={cn("grid rule-b grid-cols-1 gap-x-6 gap-y-3 py-6 lg:grid-cols-12 lg:items-baseline", className)}>
      {aside && <div className="min-w-0 lg:col-span-3">{aside}</div>}
      <div
        className={cn(
          "relative min-w-0",
          aside ? "lg:col-start-5" : "lg:col-start-1",
          aside ? (end ? "lg:col-span-4" : "lg:col-span-7") : end ? "lg:col-span-8" : "lg:col-span-8",
          line && aside && "lg:before:absolute lg:before:-inset-y-6 lg:before:-left-3 lg:before:w-px lg:before:bg-strong"
        )}
      >
        <H className="type-h4">
          {href ? (
            <Link href={href} className="rounded-sm underline decoration-transparent decoration-1 underline-offset-[0.2em] transition-colors duration-120 hover:text-primary hover:decoration-primary">
              {title}
            </Link>
          ) : (
            title
          )}
        </H>
        {end && <div className="mt-1 type-small text-muted-foreground lg:hidden">{endNode}</div>}
        {children && <div className="mt-2 max-w-measure [&>*+*]:mt-2">{children}</div>}
        {meta && <div className="mt-3 type-small text-muted-foreground">{meta}</div>}
        {actions && <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 type-small">{actions}</div>}
      </div>
      {end && (
        <div className="hidden text-right type-small text-muted-foreground lg:col-span-4 lg:col-start-9 lg:block">
          {endNode}
        </div>
      )}
    </li>
  );
}
