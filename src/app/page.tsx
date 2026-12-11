import { pageMetadata } from "@/lib/metadata";
import { SITE_NAME } from "@/lib/site";
import { Hero } from "@/components/home/hero";
import { MovedSections } from "@/components/home/moved-sections";

export const metadata = pageMetadata({
  title: SITE_NAME,
  description:
    "Abhay Kumar is a finance and economics student at Penn State, class of 2028. His work so far includes a news sentiment study and AI-agent pricing research at Penn State's Smeal College of Business.",
  path: "/",
});

/** Home: one screen. Who he is (name, lede, résumé button, LinkedIn and GitHub), then the knot. Old links to the
 *  sections that used to follow it (/#fan, /#contact) are sent on to their new pages (MovedSections). */
export default function Page() {
  return (
    <>
      <Hero />
      <MovedSections />
    </>
  );
}
