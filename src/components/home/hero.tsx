import Link from "next/link";

import { ExternalLink, TextLink } from "@/components/content/links";
import { CopyEmailButton } from "@/components/site/copy-email";
import { holdoutRows } from "@/lib/sentiment";
import { EMAIL_HREF, LINKEDIN_URL, RESUME_LABEL, RESUME_PATH } from "@/lib/site";
import { CallAnswers } from "./call-answers";
import type { HoldoutRow } from "./call-chart";
import { MakeTheCall } from "./make-the-call";

/**
 * Home hero (plan §5 wireframe): the name, the lede, the actions, the open-to line and the facts line on the left
 * (columns 1–5); "Make the call" on the right (columns 6–12). Below 1024px they stack, the person first.
 */
export function Hero() {
  // [decimal year, growth of $1 buy and hold, growth of $1 strategy]: the 523 holdout rows, unaltered.
  const rows: HoldoutRow[] = holdoutRows.map((r) => [r.year, r.buyHold, r.strategy] as const);

  return (
    <div className="site-grid gap-y-16 pt-page-top">
      <header className="col-span-full lg:col-span-5">
        <h1 className="type-display">Abhay Kumar</h1>
        <p className="mt-6 max-w-lede type-lede">
          I study finance and economics. When I can’t answer a question, I build something to test it — and ask people
          who know more.
        </p>

        <div className="mt-8 flex flex-col items-start gap-y-2 type-small">
          <p className="flex flex-col items-start gap-x-6 gap-y-2 sm:flex-row sm:items-center">
            <TextLink href="/work">See the work</TextLink>
            <a href={RESUME_PATH} className="link rounded-[2px]">
              {RESUME_LABEL}
            </a>
          </p>
          <p className="flex flex-col items-start gap-x-6 gap-y-1 sm:flex-row sm:items-center">
            <span className="flex items-center gap-x-3">
              <a href={EMAIL_HREF} className="link rounded-[2px]">
                Email
              </a>
              <CopyEmailButton />
            </span>
            <ExternalLink href={LINKEDIN_URL}>LinkedIn</ExternalLink>
          </p>
        </div>

        <p className="mt-8">
          <Link href="/about#now-h" className="link inline-flex items-start gap-2 rounded-[2px]">
            <span aria-hidden="true" className="mt-[calc(0.5lh-4px)] size-2 shrink-0 rounded-full bg-primary" />
            Open to internships in finance, consulting and research
          </Link>
        </p>
        <p className="mt-2 max-w-lede type-small text-muted-foreground">
          <TextLink href="/record#edu-h">GPA 3.99 of 4.00</TextLink>, double major in finance and economics, Penn State,
          class of 2028
        </p>
      </header>

      <div className="col-span-full min-w-0 lg:col-span-7 lg:col-start-6">
        <MakeTheCall rows={rows} />
        <noscript>
          <div className="mt-8">
            <CallAnswers />
          </div>
        </noscript>
      </div>
    </div>
  );
}
