import { pageMetadata, pageTitle } from "@/lib/metadata";
import { EMAIL_HREF, PAGES } from "@/lib/site";
import { PageHeader } from "@/components/content/page-header";
import { Section } from "@/components/content/section";
import { NextPage } from "@/components/site/page-end";
import { AlsoList } from "@/components/work/also-list";
import { CaseList } from "@/components/work/case-list";
import { ToolList } from "@/components/work/tool-list";

export const metadata = pageMetadata({
  title: pageTitle("Work"),
  description:
    "Questions Abhay Kumar has tested: a news-sentiment study that lost to buy-and-hold, an AI-agent pricing simulation and six tools built to find things out (MERIDIAN, VERITAS, Tie-Out, Lookthrough, Riverbank, Flight Deck).",
  path: "/work",
});

export default function Page() {
  return (
    <>
      <PageHeader
        title="Questions I asked, and what I found"
        lede="Each of these started with something I wanted to know. The cases show the question, the method and the answer, including when the answer was no. The tools are what I built to find out the rest. If you see a mistake in any of it, tell me."
      />

      <Section id="case-studies" title="Case studies" className="scroll-mt-6">
        <CaseList />
      </Section>

      <Section
        id="tools"
        title="Tools"
        className="scroll-mt-6"
        sub={
          <>
            All six are live. If one gives you a number that looks wrong, I’d like to hear about&nbsp;it:&nbsp;
            <a href={EMAIL_HREF} className="link rounded-[2px]">
              email me
            </a>
            .
          </>
        }
      >
        <ToolList />
      </Section>

      {/* The id is the old "Also on file" anchor, kept for old links. */}
      <Section id="also-on-file" title="Other experience" className="scroll-mt-6">
        <AlsoList />
      </Section>

      <NextPage href={PAGES.record.href} title={PAGES.record.title} />
    </>
  );
}
