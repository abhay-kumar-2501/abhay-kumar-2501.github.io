import { pageMetadata } from "@/lib/metadata";
import { SITE_NAME } from "@/lib/site";
import { NextPage } from "@/components/site/page-end";
import { Hero } from "@/components/home/hero";
import { StrategyGuess } from "@/components/home/strategy-guess";
import { CaseStudies, Contact, FanSection, Tools } from "@/components/home/sections";

export const metadata = pageMetadata({
  title: SITE_NAME,
  description:
    "Abhay Kumar is a finance and economics student at Penn State, class of 2028. His work so far includes a news sentiment study and AI-agent pricing research at Penn State's Smeal College of Business.",
  path: "/",
});

/** Home: who he is and the first-glance facts (hero and fact table), then one result to try, the research (case studies), the tools, how the hero's fan works and a contact close. */
export default function Page() {
  return (
    <>
      <Hero />
      <StrategyGuess />
      <CaseStudies />
      <Tools />
      <FanSection />
      <Contact />
      <NextPage href="/work" title="Work" />
    </>
  );
}
