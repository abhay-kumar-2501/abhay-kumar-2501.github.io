import type { ReactNode } from "react";
import Link from "next/link";

import { EMAIL_HREF } from "@/lib/site";
import { cn } from "@/lib/utils";
import { ANSWERS, ASK_LINE, MAIL_SUBJECT, QUESTIONS, type RoundLink } from "./call-content";

export const MAIL_HREF = `${EMAIL_HREF}?subject=${encodeURIComponent(MAIL_SUBJECT)}`;

/**
 * "Make the call", skipped: the four answers as a list, then the three open questions (index.html .call-static).
 * Also the no-JS state. No hooks, so the server can render it inside <noscript>. `toolLink` renders the two tool
 * links ("Try Tie-Out", "Try Lookthrough"): the client passes a live-window button; without JS they link to the
 * tools on the Work page.
 */
export function CallAnswers({
  toolLink,
  headingRef,
  actions,
}: {
  toolLink?: (link: Extract<RoundLink, { toolId: string }>) => ReactNode;
  headingRef?: React.Ref<HTMLHeadingElement>;
  actions?: ReactNode;
}) {
  return (
    <div>
      <h3 ref={headingRef} tabIndex={-1} className="type-h4">
        Four questions I asked, and what the data said
      </h3>
      <ol className="mt-4 divide-y divide-border border-y border-border">
        {ANSWERS.map((a) => (
          <li key={a.a} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-1 py-3">
            <span>{a.q}</span>
            <b className={cn("text-right type-h4 tabular", a.negative && "text-data-negative")}>{a.a}</b>
            <span className="col-span-2 -ml-1">
              {"href" in a.link ? (
                <Link href={a.link.href} className="link ml-1 rounded-sm type-small">
                  {a.link.label}
                </Link>
              ) : toolLink ? (
                toolLink(a.link)
              ) : (
                <Link href="/work#tools" className="link ml-1 rounded-sm type-small">
                  {a.link.label}
                </Link>
              )}
            </span>
          </li>
        ))}
      </ol>
      <h3 className="mt-8 type-h4">Three I can’t answer yet</h3>
      <QuestionList className="mt-3" />
      <p className="mt-4 max-w-measure">
        If you work on any of these, or think I’m asking the wrong question,{" "}
        <a href={MAIL_HREF} className="link rounded-[2px]">
          tell me
        </a>
        .
      </p>
      <div className="mt-4 -ml-1 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link href="/work" className="link ml-1 rounded-sm type-small">
          See all the work
        </Link>
        {actions}
      </div>
    </div>
  );
}

/** The three short questions, numbered (a real sequence), plain numerals in subtle. */
export function QuestionList({ className }: { className?: string }) {
  return (
    <ol className={cn("flex flex-col gap-2", className)}>
      {QUESTIONS.map((q, i) => (
        <li key={q} className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-2">
          <span className="text-subtle tabular">{i + 1}</span>
          <span>{q}</span>
        </li>
      ))}
    </ol>
  );
}

export { ASK_LINE };
