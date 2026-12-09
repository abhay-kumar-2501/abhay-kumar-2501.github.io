import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * A run of long-form text: the 33rem measure, 16px between blocks (32px above an h3/h4, 8px under it), the prose link
 * style on plain <a> (TextLink, ExternalLink and buttons style themselves), disc/decimal lists with subtle
 * markers, italic only for <em>.
 * `<Prose><p>Markets react to headlines.</p><p>...</p></Prose>`
 */
export function Prose({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "max-w-measure [&>*+*]:mt-4 [&>:is(h3,h4)]:mt-8 [&>:is(h3,h4)+*]:mt-2",
        "[&_a:not([data-slot]):not(.nav-link)]:link",
        "[&_ul]:list-disc [&_ul]:pl-[1.25em] [&_ol]:list-decimal [&_ol]:pl-[1.5em] [&_li+li]:mt-2 [&_li]:marker:text-subtle [&_em]:italic",
        className
      )}
      {...props}
    />
  );
}

// "Jan to May 2026", "Sep 2025 to May 2026", "2019 to 2023", "Oct 2024 to present": a date range never breaks
// across lines. Only month names (3 to 9 letters, capitalised) and four-digit years count as ends, so ordinary
// prose ("from 0 to 100", "Go to note") is left alone.
const MONTH = "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";
const RANGE_RE = new RegExp(
  `\\b(?:${MONTH} )?(?:\\d{4} )?(?:${MONTH}|\\d{4}) to (?:(?:${MONTH} )?\\d{4}\\b|present\\b)`,
  "g"
);

/** Wraps every date range in a string in a no-wrap span; anything that is not a string passes through. */
export function keepRangesTogether(value: ReactNode): ReactNode {
  if (typeof value !== "string") return value;
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of value.matchAll(RANGE_RE)) {
    const at = m.index ?? 0;
    if (at > last) parts.push(value.slice(last, at));
    parts.push(
      <span key={at} className="whitespace-nowrap">
        {m[0]}
      </span>
    );
    last = at + m[0].length;
  }
  if (parts.length === 0) return value;
  if (last < value.length) parts.push(value.slice(last));
  return parts;
}

/**
 * Comma-joined metadata line: small, muted, no middle dots, no tag pills. Date ranges never break.
 * `<MetaLine items={["Python", "Elastic Net", "holdout test"]} />`
 */
export function MetaLine({
  items,
  className,
  as: Comp = "p",
}: {
  items: readonly ReactNode[];
  className?: string;
  as?: "p" | "span" | "div";
}) {
  return (
    <Comp className={cn("type-small text-muted-foreground", className)}>
      {items.map((item, i) => (
        <span key={i}>
          {i > 0 && ", "}
          {keepRangesTogether(item)}
        </span>
      ))}
    </Comp>
  );
}

/**
 * A quiet paragraph under a case header ("What I took from it: ..." as running text): body size, muted, no
 * border and no bold label.
 * `<PullLine>What I took from it: the result I most want to be true is the one to check hardest.</PullLine>`
 */
export function PullLine({ className, children }: { className?: string; children: ReactNode }) {
  return <p className={cn("max-w-measure text-muted-foreground", className)}>{children}</p>;
}
