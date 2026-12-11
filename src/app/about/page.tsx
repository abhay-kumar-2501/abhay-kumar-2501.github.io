import { type ReactNode } from "react";

import { DefinitionList } from "@/components/content/definition-list";
import { PageHeader } from "@/components/content/page-header";
import { Prose } from "@/components/content/prose";
import { Section } from "@/components/content/section";
import { ContactLinks } from "@/components/site/contact";
import { NextPage } from "@/components/site/page-end";
import { pageMetadata, pageTitle } from "@/lib/metadata";
import { LOCATION, CURRENTLY, PAGES, formatMetaDate } from "@/lib/site";

export const metadata = pageMetadata({
  title: pageTitle("About"),
  description:
    "About Abhay Kumar, a Penn State finance and economics student: where he studies, what he does outside class and how to reach him.",
  path: "/about",
});

function Line({ children }: { children: ReactNode }) {
  return <p className="max-w-measure">{children}</p>;
}

export default function Page() {
  return (
    <>
      {/* Portrait slot: when a photo is supplied, place it beside the header (columns 9-12, 4:5). Nothing is rendered until then. */}
      <PageHeader title="About" lede="I study finance and economics at Penn State, manage shifts in campus dining and build small tools in my spare time." />

      <Section title="Background" id="background">
        <Prose>
          <p>
            My two majors are in two different colleges: finance at Smeal, economics in the College of the Liberal Arts.
          </p>
        </Prose>
      </Section>

      {/* "Currently" reads CURRENTLY from @/lib/site, the same source as the footer's status line. */}
      <Section
        title="Currently"
        id="now"
        sub={
          <>
            As of <time dateTime={CURRENTLY.asOf}>{formatMetaDate(CURRENTLY.asOf)}</time>.
          </>
        }
      >
        <DefinitionList
          className="max-w-measure"
          items={[
            {
              label: CURRENTLY.term,
              value: <Line>{CURRENTLY.studying.join(", ")}</Line>,
            },
            ...(CURRENTLY.workingOn ? [{ label: "Working on", value: <Line>{CURRENTLY.workingOn}</Line> }] : []),
            {
              label: "Based in",
              value: <Line>{LOCATION}</Line>,
            },
            { label: "Open to", value: <Line>{CURRENTLY.openTo}</Line> },
          ]}
        />
      </Section>

      {/* Interests, in the résumé's order; names only, so every item is treated the same. The id is the section's old name. */}
      <Section title="Interests" id="outside-class">
        <Prose>
          <p>Aviation, The Weeknd, Chipotle, Soccer.</p>
          <p>I play center midfield for fun and follow Real Madrid.</p>
        </Prose>
      </Section>

      <Section title="Contact" id="contact">
        <p className="max-w-measure">Email is the best way to reach me.</p>
        <ContactLinks />
      </Section>

      <NextPage href={PAGES.colophon.href} title={PAGES.colophon.title} />
    </>
  );
}
