import type { ReactNode } from "react";
import Link from "next/link";

import { TextLink } from "@/components/content/links";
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
 * A list title with its year just after it, small and muted on the same baseline ("Tie-Out 2026"): the tools on
 * Home and Work. Goes inside the heading, so a screen reader hears the name, then the year.
 * `<h3><TitleWithYear title="Tie-Out" year={2026} /></h3>`
 */
export function TitleWithYear({ title, year }: { title: ReactNode; year: number }) {
  return (
    <>
      {title}
      {/* A real space, so the heading's accessible name is "Tie-Out 2026", not "Tie-Out2026". */}{" "}
      <span className="ml-2 type-small font-normal text-muted-foreground tabular">{year}</span>
    </>
  );
}

/**
 * A citation-style byline under a row's title: who did it ("Abhay Kumar and Mohammed Almasbah."), small and muted,
 * ranges unbroken.
 */
function Byline({ children }: { children: ReactNode }) {
  return <p className="mt-1 max-w-measure type-small text-muted-foreground">{keepRangesTogether(children)}</p>;
}

/**
 * One row: a reading column (title, text, actions) and, from 1024px, a facts column on the right. Title is h4 size
 * (never h2). Optional pieces:
 * - `end`: the first line of the facts column (columns 8 to 12 at 1024px, 9 to 12 from 1280px, the same columns as
 *   the Home fact table, so on Home the rows' facts line up under it): role and dates, or the kind of tool, in ink (meta under it stays muted). Ranges never
 *   break. Under the title below 1024px. Left-aligned like everything else.
 * - `meta`: comma-joined metadata (use <MetaLine> or a string): under `end` in the facts column from 1024px, under
 *   the text below that (and always under the text when there is no `end`, or with `metaUnderText`: the case
 *   studies keep their methods line under the summary and put dates and setting in the facts column).
 * - `actions`: a row of text links or ghost buttons under the text ("Open site", "Source code").
 * - `href`: makes the title an internal link and adds an explicit text link to it at the head of the actions,
 *   labelled `hrefLabel` (default "Read the case study": `href` rows are the case studies). The title link stays,
 *   so the whole heading is a target too.
 * - `byline`: a citation-style line under the title (the authors, or his role), on every width: the case studies.
 * - `aside`: left column (columns 1 to 3 on desktop): a date line or a category. With `line` the holdout rule
 *   separates aside and body. `id`: anchor for the row (other pages link to it).
 * The reading column spans columns 1 to 7 (its text keeps the prose measure); with `aside`, columns 5 to 7.
 * `<Row title="News Sentiment and the S&P 500" href="/work/sentiment" end="Quantitative research, Jan to May 2026"
 *    meta="Python, Elastic Net, holdout test">We tested whether ...</Row>`
 */
export function Row({
  title,
  href,
  hrefLabel = "Read the case study",
  aside,
  byline,
  end,
  meta,
  metaUnderText = false,
  actions,
  line = false,
  headingLevel = 3,
  id,
  children,
  className,
}: {
  title: ReactNode;
  href?: string;
  /** Label of the explicit link added for `href`. */
  hrefLabel?: string;
  aside?: ReactNode;
  byline?: string;
  end?: ReactNode;
  meta?: ReactNode;
  /** Keep `meta` under the text on every width, even with `end`. */
  metaUnderText?: boolean;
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
  // With `end`, meta moves to the facts column from 1024px; without it, it stays under the text.
  const metaInFacts = Boolean(end && meta && !metaUnderText);
  const actionNodes = (href || actions) && (
    <>
      {href && (
        <TextLink href={href}>
          {hrefLabel}
          <span className="sr-only">: {title}</span>
        </TextLink>
      )}
      {actions}
    </>
  );
  return (
    <li id={id} className={cn("grid rule-b grid-cols-1 gap-x-6 gap-y-3 py-6 lg:grid-cols-12 lg:items-baseline", className)}>
      {aside && <div className="min-w-0 lg:col-span-3">{aside}</div>}
      <div
        className={cn(
          "relative min-w-0",
          aside ? "lg:col-span-3 lg:col-start-5" : "lg:col-span-7 lg:col-start-1",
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
        {byline && <Byline>{byline}</Byline>}
        {end && <div className="mt-1 type-small text-muted-foreground lg:hidden">{endNode}</div>}
        {children && <div className="mt-2 max-w-measure [&>*+*]:mt-2">{children}</div>}
        {meta && <div className={cn("mt-3 type-small text-muted-foreground", metaInFacts && "lg:hidden")}>{meta}</div>}
        {actionNodes && <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 type-small">{actionNodes}</div>}
      </div>
      {end && (
        <div className="hidden min-w-0 type-small text-muted-foreground lg:col-span-5 lg:col-start-8 lg:block xl:col-span-4 xl:col-start-9">
          <div className="text-foreground">{endNode}</div>
          {metaInFacts && <div className="mt-1">{meta}</div>}
        </div>
      )}
    </li>
  );
}
