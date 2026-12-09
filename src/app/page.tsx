import { pageMetadata } from "@/lib/metadata";
import { SITE_NAME } from "@/lib/site";
import { NextPage } from "@/components/site/page-end";
import { Hero } from "@/components/home/hero";
import { MakeTheCall } from "@/components/home/make-the-call";
import { CaseStudies, OpenQuestions, Tools } from "@/components/home/sections";

export const metadata = pageMetadata({
  title: SITE_NAME,
  description:
    "Abhay Kumar is a Penn State finance and economics student, class of 2028. He builds small tools, tests ideas and writes up what he finds, even when wrong.",
  path: "/",
});

/** Home: who he is and the first-glance facts (hero and ledger), then one result to try, the case studies, the tools, the open questions. */
export default function Page() {
  return (
    <>
      <Hero />
      <MakeTheCall />
      <CaseStudies />
      <Tools />
      <OpenQuestions />
      <NextPage href="/work" title="Work" />
    </>
  );
}
