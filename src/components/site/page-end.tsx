import Link from "next/link";
import { CaretLeft, CaretRight } from "@phosphor-icons/react/dist/ssr";

import { cn } from "@/lib/utils";

type PageRef = { href: string; title: string };

/**
 * End-of-page row (plan §5), last thing in <main> on every page except case studies (they use <CasePager>):
 * "Next:" in small muted, the page title as an h4-size link. 64px above it.
 * `<NextPage href={PAGES.record.href} title={PAGES.record.title} />`
 */
export function NextPage({ href, title, className }: PageRef & { className?: string }) {
  return (
    <nav aria-label="Next page" className={cn("mt-16", className)}>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="type-small text-muted-foreground">Next:</span>
        <Link href={href} className="link rounded-sm type-h4 decoration-transparent hover:decoration-primary">
          {title}
        </Link>
      </p>
    </nav>
  );
}

/**
 * Case-study pager (plan §5): previous case left, "All work" centre, next case right. Either end may be empty.
 * `<CasePager prev={CASES[0]} next={undefined} />`
 */
export function CasePager({ prev, next, className }: { prev?: PageRef; next?: PageRef; className?: string }) {
  return (
    <nav
      aria-label="Case studies"
      className={cn("mt-16 grid grid-cols-2 items-start gap-6 md:grid-cols-[1fr_auto_1fr]", className)}
    >
      <div className="min-w-0">
        {prev && (
          <Link href={prev.href} rel="prev" className="group flex flex-col gap-1 rounded-sm">
            <span className="inline-flex items-center gap-1 type-small text-muted-foreground">
              <CaretLeft aria-hidden className="size-4" />
              Previous case
            </span>
            <span className="link type-h4 decoration-transparent group-hover:decoration-primary">{prev.title}</span>
          </Link>
        )}
      </div>
      <Link
        href="/work"
        className="col-span-2 row-start-2 nav-link self-center justify-self-start rounded-sm type-small md:col-span-1 md:col-start-2 md:row-start-1 md:justify-self-center"
      >
        All work
      </Link>
      <div className="col-start-2 min-w-0 justify-self-end text-right md:col-start-3">
        {next && (
          <Link href={next.href} rel="next" className="group flex flex-col items-end gap-1 rounded-sm">
            <span className="inline-flex items-center gap-1 type-small text-muted-foreground">
              Next case
              <CaretRight aria-hidden className="size-4" />
            </span>
            <span className="link type-h4 decoration-transparent group-hover:decoration-primary">{next.title}</span>
          </Link>
        )}
      </div>
    </nav>
  );
}
