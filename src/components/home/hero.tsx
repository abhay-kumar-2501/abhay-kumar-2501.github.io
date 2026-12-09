import { ExternalLink, Ledger, Portrait, TextLink } from "@/components/content";
import { CopyEmailButton, ResumeButton } from "@/components/site";
import { EMAIL, EMAIL_HREF, GITHUB_URL, LINKEDIN_URL } from "@/lib/site";

/**
 * Home hero: everything a first-time reader needs without scrolling.
 * - Columns 1 to 7: the name, one sentence (school, majors, class year), the résumé button and three text links.
 * - Columns 9 to 12 from 1024px: the ledger, a short ruled statement of the facts (degrees, graduation, GPA, what
 *   he is looking for, email), top-aligned to the name's cap height. Below 1024px it stacks under the links.
 * - The portrait renders nothing until PORTRAIT.src is set in @/lib/site. Then: 200px wide (4:5) above the ledger
 *   from 1024px; 96px wide left of the name below that, so the ledger stays above the fold on a phone.
 */
export function Hero() {
  return (
    <header className="site-grid pt-page-top">
      <div className="col-span-full lg:col-span-7">
        <div className="flex items-end gap-4">
          <Portrait width={96} className="shrink-0 lg:hidden" />
          <h1 className="type-display">Abhay Kumar</h1>
        </div>
        <p className="mt-6 max-w-lede type-lede">
          I&apos;m a finance and economics student at Penn State, class of 2028. When I can&apos;t answer a question,
          I build something to test it and ask people who know more.
        </p>

        <div className="mt-8 flex flex-col gap-x-6 gap-y-2 sm:flex-row sm:flex-wrap sm:items-center">
          <ResumeButton className="w-full sm:w-auto" />
          <p className="flex flex-wrap gap-x-6 type-small [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center sm:[&>a]:min-h-0">
            <TextLink href="/work">See my work</TextLink>
            <ExternalLink href={LINKEDIN_URL}>LinkedIn</ExternalLink>
            <ExternalLink href={GITHUB_URL}>GitHub</ExternalLink>
          </p>
        </div>
      </div>

      <div className="col-span-full mt-6 max-w-measure lg:col-span-4 lg:col-start-9 lg:mt-0 lg:max-w-none lg:pt-3">
        <Portrait width={200} preload className="mb-6 hidden lg:block" />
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
    </header>
  );
}
