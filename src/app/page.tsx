import { pageMetadata } from "@/lib/metadata";
import { SITE_NAME } from "@/lib/site";
import { NextPage } from "@/components/site/page-end";
import { Hero } from "@/components/home/hero";
import { MakeTheCall } from "@/components/home/make-the-call";
import { CaseStudies, Contact, Tools } from "@/components/home/sections";

export const metadata = pageMetadata({
  title: SITE_NAME,
  description:
    "Abhay Kumar is a finance and economics student at Penn State, class of 2028. So far he has worked on a class project testing news sentiment against the S&P 500 and summer research at Smeal on an AI-agent pricing simulation.",
  path: "/",
});

/** Home: who he is and the first-glance facts (hero and ledger), then one result to try, the research (case studies), the tools and a contact close. */
export default function Page() {
  return (
    <>
      <Hero />
      <MakeTheCall />
      <CaseStudies />
      <Tools />
      <Contact />
      <NextPage href="/work" title="Work" />
    </>
  );
}
