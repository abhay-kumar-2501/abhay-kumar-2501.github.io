import { pageMetadata } from "@/lib/metadata";
import { SITE_NAME } from "@/lib/site";
import { NextPage } from "@/components/site/page-end";
import { Hero } from "@/components/home/hero";
import { MakeTheCall } from "@/components/home/make-the-call";
import { CaseStudies, Tools } from "@/components/home/sections";

export const metadata = pageMetadata({
  title: SITE_NAME,
  description:
    "Abhay Kumar is a Penn State finance and economics student, class of 2028. He has tested news sentiment against the S&P 500, built an AI-agent pricing simulation and made six tools.",
  path: "/",
});

/** Home: who he is and the first-glance facts (hero and ledger), then one result to try, the case studies, the tools. */
export default function Page() {
  return (
    <>
      <Hero />
      <MakeTheCall />
      <CaseStudies />
      <Tools />
      <NextPage href="/work" title="Work" />
    </>
  );
}
