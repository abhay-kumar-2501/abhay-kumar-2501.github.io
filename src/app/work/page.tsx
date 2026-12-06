import { pageMetadata, pageTitle } from "@/lib/metadata";
import { EMAIL_HREF, PAGES } from "@/lib/site";
import { PageHeader } from "@/components/content/page-header";
import { Section } from "@/components/content/section";
import { TextLink } from "@/components/content/links";
import { NextPage } from "@/components/site/page-end";
import { AlsoList } from "@/components/work/also-list";
import { CaseList } from "@/components/work/case-list";
import { ToolList } from "@/components/work/tool-list";
import { ALSO_ITEMS, CASE_ITEMS, TOOL_ITEMS } from "@/components/work/content";

export const metadata = pageMetadata({
  title: pageTitle("Work"),
  description:
    "Questions Abhay Kumar has tested: a news-sentiment study that lost to buy-and-hold, an AI-agent pricing simulation and six tools built to find things out (MERIDIAN, VERITAS, Tie-Out, Lookthrough, Riverbank, Flight Deck).",
  path: "/work",
});

/** In-page index under the lede: the old hero summary (counts and period), as a comma-joined metadata line. */
const INDEX = [
  { href: "#case-studies", label: "Case studies", count: CASE_ITEMS.length },
  { href: "#tools", label: "Tools", count: TOOL_ITEMS.length },
  { href: "#also-on-file", label: "Also on file", count: ALSO_ITEMS.length },
];

export default function Page() {
  return (
    <>
      <PageHeader
        title="Questions I asked, and what I found."
        lede="Each of these started with something I wanted to know. The cases show the question, the method and the answer — including when the answer was no. The tools are what I built to find out the rest. If you see a mistake in any of it, tell me."
        meta={
          <>
            {INDEX.map((entry, i) => (
              <span key={entry.href}>
                <TextLink href={entry.href} tone="quiet">
                  {entry.label} <span className="tabular">({entry.count})</span>
                </TextLink>
                {/* The last comma is non-breaking so the period never wraps alone. */}
                {i === INDEX.length - 1 ? ", " : ", "}
              </span>
            ))}
            <span className="tabular">2025–2026</span>
          </>
        }
      />

      <Section id="case-studies" title="Case studies">
        <CaseList />
      </Section>

      <Section
        id="tools"
        title="Tools"
        sub={
          <>
            All six are live. If one gives you a number that looks wrong, I’d like to hear about&nbsp;it:&nbsp;
            <a href={EMAIL_HREF} className="link rounded-[2px]">
              email me
            </a>
            .
          </>
        }
      >
        <ToolList />
      </Section>

      <Section id="also-on-file" title="Also on file">
        <AlsoList />
      </Section>

      <NextPage href={PAGES.record.href} title={PAGES.record.title} />
    </>
  );
}
