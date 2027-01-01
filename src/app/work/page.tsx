import { pageMetadata, pageTitle } from "@/lib/metadata";
import { PAGES } from "@/lib/site";
import { TextLink } from "@/components/content/links";
import { PageHeader } from "@/components/content/page-header";
import { Section } from "@/components/content/section";
import { NextPage } from "@/components/site/page-end";
import { ToolList } from "@/components/work/tool-list";
import { CaseStudies, FanSection } from "@/components/home/sections";
import { StrategyGuess } from "@/components/home/strategy-guess";

export const metadata = pageMetadata({
  title: pageTitle("Work"),
  description:
    "Work by Abhay Kumar: a study of news sentiment and the S&P 500, an AI-agent pricing simulation and seven personal projects, including a savings check on a demo merger.",
  path: "/work",
});

/** Work: the research (case studies), the guess at the sentiment study's result, the seven tools and how the Home knot's
 *  simulation works. */
export default function Page() {
  return (
    <>
      <PageHeader
        title="Work"
        lede={
          <>
            Two research projects written up as case studies, and{" "}
            <TextLink href="#tools" className="whitespace-nowrap">seven personal projects</TextLink> I built.
          </>
        }
      />

      <CaseStudies />

      <StrategyGuess />

      <Section id="tools" title="Personal projects" className="scroll-mt-6">
        <ToolList />
      </Section>

      <FanSection />

      <NextPage href={PAGES.experience.href} title={PAGES.experience.title} />
    </>
  );
}
