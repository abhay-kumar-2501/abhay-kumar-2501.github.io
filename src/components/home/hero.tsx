import { FactTable } from "@/components/content/fact-table";
import { TextLink } from "@/components/content/links";
import { Portrait } from "@/components/content/portrait";
import { PROFILES, ProfileLink } from "@/components/site/contact";
import { CopyEmailButton } from "@/components/site/copy-email";
import { ResumeButton } from "@/components/site/resume";
import { CASES, EMAIL, EMAIL_HREF, CURRENTLY } from "@/lib/site";
import { MonteCarloFan } from "./monte-carlo-fan";

const [EMAIL_LOCAL, EMAIL_DOMAIN] = EMAIL.split("@");

/**
 * Home hero: everything a first-time reader needs without scrolling, then the fan.
 * - Columns 1 to 7: the name, three short sentences (school, majors, class year; the kind of work he likes; then the
 *   two research projects, linked to their case studies), the résumé button and three text links
 *   (LinkedIn and GitHub with their monochrome marks before the word and no arrow, as in the footer), on one row from 1280px. At 1024 to 1279px
 *   the marks make the row wider than columns 1 to 7, so the links wrap under the button there.
 * - The right column (8 to 12 at 1024px, 9 to 12 from 1280px) is top-aligned to the name's cap height (`lg:pt-3`).
 * - Without a photo (the default; PORTRAIT.src is null) it holds only the fact table: its strong top rule sits on the
 *   name's cap height and its double rule on the bottom edge of the résumé button, so both columns start and end
 *   together (the fact table's rows share the spare height, see below). With a photo, the portrait (240x300, 4:5) takes the cap-height line and the fact table follows under it.
 * - Below 1024px everything stacks in reading order; a photo sits beside the name (112px from 768px, 96px on a
 *   phone) so the fact table stays on the first screen. Without one the name row reserves nothing.
 * - Under it all, `MonteCarloFan` (./monte-carlo-fan.tsx): the latest 600 simulated runs of $1 in U.S. stocks over 20 years,
 *   each made of 20 calendar years of history drawn at random, as a fan of hairlines across the full container
 *   width ($1 on the left edge, under the name's left edge; the density bar ending under the fact table's right
 *   edge), 32px under the button row, with history's median and percentile lines. The run in progress grows in ink.
 *   Its caption links to the "How the fan works" section, where the full tool is.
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
            I&apos;m a finance and economics student at Penn State, class of 2028. I like work that ends in a number I
            can check. So far that&apos;s been a class project testing{" "}
            <TextLink href={CASES[0].href}>news sentiment against the S&amp;P 500</TextLink> and summer research at
            the Smeal College of Business on{" "}
            <TextLink href={CASES[1].href}>
              {/* Kept whole: on a phone it would otherwise break as "AI- / agent". */}
              an <span className="whitespace-nowrap">AI-agent</span> pricing simulation
            </TextLink>
            .
          </p>

          <div
            className="mt-8 flex flex-col gap-x-6 gap-y-2 sm:gap-y-3 sm:w-fit sm:flex-row sm:flex-wrap sm:items-center xl:w-max xl:flex-nowrap"
          >
            <ResumeButton className="w-full sm:w-auto" />
            <p className="flex flex-wrap gap-x-6 type-small [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center sm:[&>a]:min-h-0">
              <TextLink href="/work">See my work</TextLink>
              {/* Monochrome marks before the word, no arrow (currentColor, 16px, 6px gap), as in the footer. */}
              {PROFILES.map((p) => (
                <ProfileLink key={p.label} profile={p} />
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
          {/* From 1024px the fact table fills the column down to the résumé button's bottom edge: its rows are grid tracks
              that share the spare height equally, each row's text centred in its own track. */}
          <FactTable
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
                value: CURRENTLY.openTo,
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

      <MonteCarloFan className="mt-8" />
    </div>
  );
}
