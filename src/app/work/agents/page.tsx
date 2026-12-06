import { pageMetadata } from "@/lib/metadata";
import { PageHeader } from "@/components/content/page-header";
import { CasePager } from "@/components/site/page-end";

export const metadata = pageMetadata({
  title: "Agents at Market — Abhay Kumar",
  description:
    "Case 02.2: as an undergraduate research assistant at Penn State Smeal, I built a Python pricing simulation in which four AI agents replicate a human-participant economics experiment.",
  path: "/work/agents",
});

export default function Page() {
  return (
    <>
      <PageHeader title="Agents at Market" back={{ href: "/work", label: "Work" }} lede="Placeholder: this page has not been ported yet." />
      <CasePager prev={{ href: "/work/sentiment", title: "Reading the News" }} />
    </>
  );
}
