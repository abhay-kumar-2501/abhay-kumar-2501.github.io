import { GithubLogo, LinkedinLogo } from "@phosphor-icons/react/dist/ssr";

import { Ledger, Portrait, TextLink } from "@/components/content";
import { CopyEmailButton, ResumeButton } from "@/components/site";
import { CREDENTIALS } from "@/components/record/data";
import { CASES, EMAIL, EMAIL_HREF, GITHUB_URL, LINKEDIN_URL, NOW } from "@/lib/site";
import { LedgerPaper } from "./ledger-paper";

const [EMAIL_LOCAL, EMAIL_DOMAIN] = EMAIL.split("@");

const PROFILES = [
  { href: LINKEDIN_URL, label: "LinkedIn", Icon: LinkedinLogo },
  { href: GITHUB_URL, label: "GitHub", Icon: GithubLogo },
] as const;

/**
 * Home hero: everything a first-time reader needs without scrolling, then the paper.
 * - Columns 1 to 7: the name, two sentences (school, majors, class year; then the work, its two research phrases
 *   linked to their case studies), the credentials line (honors in words, small and muted), the résumé button and three text links
 *   (LinkedIn and GitHub with their monochrome marks before the word and no arrow, as in the footer), on one row from 1280px. At 1024 to 1279px
 *   the marks make the row wider than columns 1 to 7, so the links wrap under the button there.
 * - The right column (8 to 12 at 1024px, 9 to 12 from 1280px) is top-aligned to the name's cap height (`lg:pt-3`).
 * - Without a photo (the default; PORTRAIT.src is null) it holds only the ledger: its strong top rule sits on the
 *   name's cap height and its double rule on the bottom edge of the résumé button, so both columns start and end
 *   together (the ledger's rows share the spare height, see below). With a photo, the portrait (240x300, 4:5) takes the cap-height line and the ledger follows under it.
 * - Below 1024px everything stacks in reading order; a photo sits beside the name (112px from 768px, 96px on a
 *   phone) so the ledger stays on the first screen. Without one the name row reserves nothing.
 * - Under it all, `LedgerPaper`: from 640px a fixed band (280px, 336px from 1024px) of accountant's columnar
 *   paper with the S&P 500 pencilled on it, a pencil note naming it and three pencilled figures, which you can read
 *   month by month or measure; on a phone a compact strip of the same line (see ledger-paper.tsx).
 */
export function Hero() {
  return (
    <div>
      <header className="site-grid pt-page-top">
        <div className="col-span-full lg:col-span-7">
          <div className="flex items-end gap-4">
            <Portrait width={96} className="shrink-0 md:hidden" />
            <Portrait
              width={112}
              className="hidden shrink-0 md:block lg:hidden"
            />
            <h1 className="w-fit type-display">
              Abhay Kumar
            </h1>
          </div>
          <p className="mt-6 max-w-lede type-lede">
            I&apos;m a finance and economics student at Penn State, class of 2028. I&apos;ve tested{" "}
            <TextLink href={CASES[0].href}>news sentiment against the S&amp;P 500</TextLink>, built{" "}
            <TextLink href={CASES[1].href}>an AI-agent pricing simulation</TextLink> at Smeal and made six tools of my
            own.
          </p>
          {/* The credentials line: honors in words, commas only. */}
          <p className="mt-4 type-small text-muted-foreground">{CREDENTIALS}</p>

          <div
            className="mt-8 flex flex-col gap-x-6 gap-y-2 sm:w-fit sm:flex-row sm:flex-wrap sm:items-center xl:w-max xl:flex-nowrap"
          >
            <ResumeButton className="w-full sm:w-auto" />
            <p className="flex flex-wrap gap-x-6 type-small [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center sm:[&>a]:min-h-0">
              <TextLink href="/work">See my work</TextLink>
              {/* Monochrome marks before the word, no arrow (currentColor, 16px, 6px gap), as in the footer. */}
              {PROFILES.map(({ href, label, Icon }) => (
                <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="link gap-1.5 rounded-[2px]">
                  <Icon aria-hidden className="size-4 shrink-0" />
                  {label}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              ))}
            </p>
          </div>
        </div>

        <div className="col-span-full mt-6 max-w-measure lg:col-span-5 lg:col-start-8 lg:mt-0 lg:flex lg:max-w-none lg:flex-col lg:pt-3 xl:col-span-4 xl:col-start-9">
          <Portrait
            width={240}
            preload
            className="mb-8 hidden lg:block"
          />
          {/* From 1024px the ledger fills the column down to the résumé button's bottom edge: its rows are grid tracks
              that share the spare height equally, each row's text centred in its own track. */}
          <Ledger
            className="lg:grid lg:flex-1 lg:[&>div]:content-center"
            rows={[
              {
                label: "Degrees",
                // No-break spaces: on a narrow phone it wraps as "B.S. Finance and / B.S. Economics".
                value: "B.S.\u00a0Finance\u00a0and B.S.\u00a0Economics",
              },
              { label: "Graduating", value: "May 2028 (expected)" },
              { label: "GPA", value: "3.99 of 4.00", figure: true },
              {
                label: "Looking for",
                value: NOW.openTo,
              },
              {
                label: "Email",
                value: (
                  <a href={EMAIL_HREF} className="link rounded-[2px]">
                    {/* The address may break only after the "@". */}
                    {EMAIL_LOCAL}@
                    <wbr />
                    {EMAIL_DOMAIN}
                  </a>
                ),
                action: <CopyEmailButton className="-ml-1" />,
              },
            ]}
          />
        </div>
      </header>

      <LedgerPaper className="mt-8 sm:mt-0" />
    </div>
  );
}
