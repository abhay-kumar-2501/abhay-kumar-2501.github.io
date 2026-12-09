import { pageMetadata } from "@/lib/metadata";
import { SITE_NAME } from "@/lib/site";
import { NextPage } from "@/components/site/page-end";
import { Hero } from "@/components/home/hero";
import { OpenQuestions, SelectedWork, Tools } from "@/components/home/sections";

export const metadata = pageMetadata({
  title: SITE_NAME,
  description:
    "Abhay Kumar studies finance and economics at Penn State. When he can’t answer a question, he builds something to test it and writes up what he finds, including when he was wrong.",
  path: "/",
});

/** Home (design audit direction 1): the hero with "Make the call", then the work, the tools, the open questions. */
export default function Page() {
  return (
    <>
      <Hero />
      <SelectedWork />
      <Tools />
      <OpenQuestions />
      <NextPage href="/work" title="Work" />
    </>
  );
}
