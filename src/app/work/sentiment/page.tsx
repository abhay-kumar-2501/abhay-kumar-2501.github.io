import { pageMetadata } from "@/lib/metadata";
import { PageHeader } from "@/components/content/page-header";
import { CasePager } from "@/components/site/page-end";

export const metadata = pageMetadata({
  title: "Reading the News — Abhay Kumar",
  description:
    "Case 02.1: a Data Science for Finance class project on whether daily news sentiment predicts the S&P 500. 6.5M stories, one Elastic Net, 522 unseen trading days: the strategy lost 12.95% while buy-and-hold gained 47.09%. IC −0.02.",
  path: "/work/sentiment",
});

export default function Page() {
  return (
    <>
      <PageHeader title="Reading the News" back={{ href: "/work", label: "Work" }} lede="Placeholder: this page has not been ported yet." />
      <CasePager next={{ href: "/work/agents", title: "Agents at Market" }} />
    </>
  );
}
