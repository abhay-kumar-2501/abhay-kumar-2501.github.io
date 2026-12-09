import { ExternalLink, Ledger, Portrait, TextLink } from "@/components/content";
import { CopyEmailButton, ResumeButton } from "@/components/site";
import { EMAIL, EMAIL_HREF, GITHUB_URL, LINKEDIN_URL } from "@/lib/site";
import { Waterfall } from "./waterfall";

/**
 * Home hero: everything a first-time reader needs without scrolling, over the market waterfall.
 * - The waterfall (canvas, full bleed, behind everything, Home only) falls from the top of the hero and pools in
 *   4 ruled lines in the spacer at the bottom of the first screen. Every text block carries `data-quiet`, so the
 *   water thins out behind it.
 * - Columns 1 to 7: the name, one sentence (school, majors, class year), the résumé button and three text links.
 * - Columns 9 to 12 from 1024px: the portrait (240x300, 4:5) and under it the ledger, a short ruled statement of
 *   the facts (degrees, graduation, GPA, what he is looking for, email), top-aligned to the name's cap height.
 * - Below 1024px everything stacks in reading order, the portrait beside the name (112px from 768px, 96px on a
 *   phone) so the ledger stays on the first screen.
 * - The portrait renders nothing in production until PORTRAIT.src is set in @/lib/site; the ledger then starts at
 *   the top of the right column.
 */
export function Hero() {
  return (
    <div className="relative isolate flex flex-col lg:min-h-[calc(100dvh-4rem)]">
      <Waterfall />

      <header className="site-grid pt-page-top">
        <div className="col-span-full lg:col-span-7">
          <div className="flex items-end gap-4">
            <Portrait width={96} quiet className="shrink-0 md:hidden" />
            <Portrait width={112} quiet className="hidden shrink-0 md:block lg:hidden" />
            <h1 data-quiet className="w-fit type-display">
              Abhay Kumar
            </h1>
          </div>
          <p data-quiet className="mt-6 max-w-lede type-lede">
            I&apos;m a finance and economics student at Penn State, class of 2028. When I can&apos;t answer a
            question, I build something to test it and ask people who know more.
          </p>

          <div
            data-quiet
            className="mt-8 flex flex-col gap-x-6 gap-y-2 sm:w-fit sm:flex-row sm:flex-wrap sm:items-center"
          >
            <ResumeButton className="w-full sm:w-auto" />
            <p className="flex flex-wrap gap-x-6 type-small [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center sm:[&>a]:min-h-0">
              <TextLink href="/work">See my work</TextLink>
              <ExternalLink href={LINKEDIN_URL}>LinkedIn</ExternalLink>
              <ExternalLink href={GITHUB_URL}>GitHub</ExternalLink>
            </p>
          </div>
        </div>

        <div className="col-span-full mt-6 max-w-measure lg:col-span-4 lg:col-start-9 lg:mt-0 lg:max-w-none lg:pt-3">
          <Portrait width={240} preload quiet className="mb-8 hidden lg:block" />
          <div data-quiet>
            <Ledger
              rows={[
                { label: "Degrees", value: "B.S. Finance and B.S. Economics" },
                { label: "Graduating", value: "May 2028 (expected)" },
                { label: "GPA", value: "3.99 of 4.00", figure: true },
                { label: "Looking for", value: "Internships in finance, consulting and research" },
                {
                  label: "Email",
                  value: (
                    <a href={EMAIL_HREF} className="link rounded-[2px]">
                      {EMAIL}
                    </a>
                  ),
                  action: <CopyEmailButton className="-ml-1" />,
                },
              ]}
            />
          </div>
        </div>
      </header>

      {/* The pool: the waterfall's ruled surface sits in this band at the bottom of the first screen. */}
      <div aria-hidden className="min-h-24 flex-1 sm:min-h-32" />
    </div>
  );
}
