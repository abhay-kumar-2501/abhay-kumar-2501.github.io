import { PageHeader } from "@/components/content/page-header";
import { Section } from "@/components/content/section";
import { ReceivablesExample } from "@/components/work/receivables-example";
import { ToolLinks } from "@/components/work/tool-links";
import { pageMetadata, pageTitle } from "@/lib/metadata";
import { githubRepoUrl, PAGES } from "@/lib/site";
import { toolById } from "@/lib/tools";

export const metadata = pageMetadata({
  title: pageTitle(PAGES.veritas.title),
  description:
    "One check from VERITAS, Abhay Kumar's personal project on SEC filings, worked through with illustrative figures: what a jump in receivables can mean and what it doesn't prove.",
  path: PAGES.veritas.href,
  type: "article",
});

const SOURCE = githubRepoUrl("veritas");
const METHOD = {
  href: `${SOURCE}/blob/main/docs/METHODOLOGY.md#a1-receivables-outpacing-sales-dso-scored`,
  label: "Read the method",
};

/**
 * One VERITAS check, worked through: the VERITAS row's first link on Work, because the live app sleeps. Nothing here
 * depends on the app; it is all in the page's own HTML. A worked example, not a case study, so it is in PAGES, not
 * CASES: no pager and no "Go to a section" list.
 */
export default function Page() {
  const tool = toolById("veritas");
  return (
    <>
      <PageHeader
        title={PAGES.veritas.title}
        back={{ href: PAGES.work.href, label: "Back to Work" }}
        lede="VERITAS is a personal project of mine. It compares what a company's management says in its SEC filings with the company's own numbers. This is one of its checks, worked through."
        meta="Illustrative figures for a fictional company, over a 90-day quarter."
      >
        <ReceivablesExample />
      </PageHeader>

      <Section id="not-proof" title="What it doesn't prove">
        <p className="max-w-measure">
          A warning is a reason to ask, not a sign that anyone did something wrong. Customers may be paying more slowly.
          More of the sales may have come late in the quarter, so the bills weren&apos;t due yet. Or the mix of customers
          may have shifted toward ones with longer to pay.
        </p>
      </Section>

      <Section id="other-checks" title="What else it looks at">
        <p className="max-w-measure">
          Other checks ask whether inventory is piling up faster than it sells, whether profit is turning into cash, and
          whether costs described as one-time keep coming back. When management&apos;s own words point the other way from a
          number, VERITAS shows the quote next to it. It also sets this year&apos;s footnotes beside last year&apos;s.
        </p>
        {tool && (
          <div className="mt-6">
            <ToolLinks tool={tool} source={SOURCE} lead={METHOD} />
          </div>
        )}
      </Section>
    </>
  );
}
