import { pageMetadata, pageTitle } from "@/lib/metadata";
import { PAGES } from "@/lib/site";
import { PageHeader } from "@/components/content/page-header";
import { Section } from "@/components/content/section";
import { NextPage } from "@/components/site/page-end";
import { CaseList } from "@/components/work/case-list";
import { ToolList } from "@/components/work/tool-list";

export const metadata = pageMetadata({
  title: pageTitle("Work"),
  description:
    "Work by Abhay Kumar: a news-sentiment study that lost to buy and hold, an AI-agent pricing simulation and six tools, including a merger-savings check.",
  path: "/work",
});

export default function Page() {
  return (
    <>
      <PageHeader
        title="Work"
        lede="Two research projects written up as case studies, and six tools I built."
      />

      {/* The id is the section's old name, kept for old links. */}
      <Section id="case-studies" title="Research" className="scroll-mt-6">
        <CaseList />
      </Section>

      <Section id="tools" title="Tools" className="scroll-mt-6">
        <ToolList />
      </Section>

      <NextPage href={PAGES.experience.href} title={PAGES.experience.title} />
    </>
  );
}
