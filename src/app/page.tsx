import { pageMetadata } from "@/lib/metadata";
import { SITE_NAME } from "@/lib/site";
import { NextPage } from "@/components/site/page-end";
import { Hero } from "@/components/home/hero";
import { BuiltToFindOut, InFigures, OffTheClock, OpenQuestions, SelectedWork } from "@/components/home/sections";

export const metadata = pageMetadata({
  title: SITE_NAME,
  description:
    "Abhay Kumar — I study finance and economics at Penn State. When I can’t answer a question, I build something to test it and write up what I find, including when I was wrong.",
  path: "/",
});

/** Home (plan §5 wireframe): the hero with "Make the call", then the work, the tools, the open questions, the figures. */
export default function Page() {
  return (
    <>
      <Hero />
      <SelectedWork />
      <BuiltToFindOut />
      <OpenQuestions />
      <InFigures />
      <OffTheClock />
      <NextPage href="/work" title="Work" />
    </>
  );
}
