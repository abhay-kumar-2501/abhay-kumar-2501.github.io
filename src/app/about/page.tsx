import { type ReactNode } from "react";

import { DefinitionList } from "@/components/content/definition-list";
import { TextLink } from "@/components/content/links";
import { PageHeader } from "@/components/content/page-header";
import { Prose } from "@/components/content/prose";
import { Section } from "@/components/content/section";
import { ContactLinks } from "@/components/site/contact";
import { NextPage } from "@/components/site/page-end";
import { pageMetadata, pageTitle } from "@/lib/metadata";
import { CASES, LOCATION, CURRENTLY, PAGES, formatMetaDate } from "@/lib/site";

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
            My two majors are in two different colleges: finance at Smeal, economics in the College of the Liberal Arts. The
            work I enjoy most ends in a number I can check: testing a trading strategy on past data, reading a company filing or building a staff schedule.
          </p>
          <p>
            In a class project, a teammate and I tested whether news sentiment predicts the S&amp;P&nbsp;500. Our strategy lost
            to buy and hold on days the model had never seen, and working out why is most of{" "}
            <TextLink href={CASES[0].href}>the case study</TextLink>. Over the summer I was a research assistant at
            Smeal, replicating a published adverse-selection experiment with AI agents as the sellers. On my own I
            build small tools and put them online. There are six so far, from a county-by-county business map to a poker odds tool, and
            they&apos;re all on the <TextLink href={`${PAGES.work.href}#tools`}>Work page</TextLink>.
          </p>
          <p>
            I also work as a senior student manager at a campus dining facility with about 250 staff, where I run shifts
            and build the weekly schedules from demand forecasts and labor costs. It&apos;s the most hands-on work with
            costs I&apos;ve done so far. Outside that I&apos;ve mentored first-year students through LEAP and prepared tax
            returns as a Volunteer Income Tax Assistance (VITA) volunteer.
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
