import Link from "next/link";

import { cn } from "@/lib/utils";

type PageRef = { href: string; title: string };

function EndRow({ label, page, rel }: { label: string; page: PageRef; rel?: "prev" | "next" }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      <span className="type-small text-muted-foreground">{label}</span>
      <Link href={page.href} rel={rel} className="link rounded-sm type-h4 decoration-transparent hover:decoration-primary">
        {page.title}
      </Link>
    </p>
  );
}

/**
 * End-of-page row, the last thing in <main> on every page except case studies (they use <CasePager>):
 * "Next page" in small muted, the page title as an h4-size link. 64px above it.
 * `<NextPage href={PAGES.experience.href} title={PAGES.experience.title} />`
 */
export function NextPage({ href, title, className }: PageRef & { className?: string }) {
  return (
    <nav aria-label="Next page" className={cn("mt-16", className)}>
      <EndRow label="Next page" page={{ href, title }} />
    </nav>
  );
}

/**
 * Case-study pager: left-aligned rows like <NextPage>, "Next case study" first, then "Previous case study". Either may be
 * empty. The way back to all work is the "Back to Work" link at the top of the case.
 * `<CasePager prev={CASES[0]} />`
 */
export function CasePager({ prev, next, className }: { prev?: PageRef; next?: PageRef; className?: string }) {
  if (!prev && !next) return null;
  return (
    <nav aria-label="Case studies" className={cn("mt-16 flex flex-col gap-3", className)}>
      {next && <EndRow label="Next case study" page={next} rel="next" />}
      {prev && <EndRow label="Previous case study" page={prev} rel="prev" />}
    </nav>
  );
}
