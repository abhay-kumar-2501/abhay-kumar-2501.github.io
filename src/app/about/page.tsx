import { type ReactNode } from "react";

import { DefinitionList } from "@/components/content/definition-list";
import { ExternalLink, TextLink } from "@/components/content/links";
import { PageHeader } from "@/components/content/page-header";
import { Prose } from "@/components/content/prose";
import { Section } from "@/components/content/section";
import { ContactLinks } from "@/components/site/contact";
import { NextPage } from "@/components/site/page-end";
import { pageMetadata, pageTitle } from "@/lib/metadata";
import { CASES, LOCATION, NOW, PAGES, formatMetaDate } from "@/lib/site";
import { toolById } from "@/lib/tools";

export const metadata = pageMetadata({
  title: pageTitle("About"),
  description:
    "About Abhay Kumar, a Penn State finance and economics student: where he studies, what he does outside class and how to reach him.",
  path: "/about",
});

function Line({ children }: { children: ReactNode }) {
  return <p className="max-w-measure">{children}</p>;
}

const FLIGHT_DECK = toolById("flight-deck");

/** Interests, as on the résumé (Aviation, The Weeknd, Chipotle, Soccer), each with at most a few plain words. */
const INTERESTS: readonly { name: string; detail?: ReactNode }[] = [
  { name: "The Weeknd", detail: "Open Hearts, Secrets, Less Than Zero, Scared To Live and Montreal" },
  { name: "Real Madrid", detail: "I also play center midfield, for fun" },
  {
    name: "Aviation",
    detail: FLIGHT_DECK && (
      <>
        I built <ExternalLink href={FLIGHT_DECK.open}>Flight Deck</ExternalLink> to learn how aircraft systems work
      </>
    ),
  },
  { name: "Chipotle" },
];

export default function Page() {
  return (
    <>
      {/* Portrait slot: when a photo is supplied, place it beside the header (columns 9-12, 4:5). Nothing is rendered until then. */}
      <PageHeader title="About" lede="I study finance and economics at Penn State, manage shifts in campus dining and build small tools on the side." />

      <Section title="Background" id="background">
        <Prose>
          <p>
            My two majors sit in two colleges: finance at Smeal, economics in the College of the Liberal Arts. I like
            work that ends in a number I can check, like a backtest, a company filing or a staff schedule.
          </p>
          <p>
            In a class project, a teammate and I tested whether news sentiment predicts the S&amp;P 500. Our strategy lost
            to buy and hold on days the model had never seen, and working out why is most of{" "}
            <TextLink href={CASES[0].href}>the case study</TextLink>. Over the summer I was a research assistant at
            Smeal, where I replicated a published adverse-selection experiment with four AI agents as the sellers and
            revised the design over 20+ trials after faculty feedback. On my own I build small tools and put them online. There are six so far, from a market lookup to a poker helper,
            and they&apos;re all on the <TextLink href={`${PAGES.work.href}#tools`}>Work page</TextLink>.
          </p>
          <p>
            I also work as a senior student manager at a campus dining facility with about 250 staff. I direct 40+
            employees per shift. I control labor spend across 200+ weekly shifts by building schedules from demand forecasts
            and cost analysis. It&apos;s the most hands-on finance I&apos;ve done so far. I&apos;ve also mentored about 70 first-year students
            through LEAP and prepared tax returns as a Volunteer Income Tax Assistance (VITA) volunteer.
          </p>
        </Prose>
      </Section>

      {/* "Currently" reads NOW from @/lib/site, the same source as the footer's status line. */}
      <Section
        title="Currently"
        id="now"
        sub={
          <>
            {NOW.line}, as of <time dateTime={NOW.asOf}>{formatMetaDate(NOW.asOf)}</time>.
          </>
        }
      >
        <DefinitionList
          items={[
            {
              label: NOW.term,
              value: <Line>{NOW.studying.join(", ")}</Line>,
            },
            ...(NOW.workingOn ? [{ label: "Working on", value: <Line>{NOW.workingOn}</Line> }] : []),
            {
              label: "Based in",
              value: <Line>{LOCATION}</Line>,
            },
            { label: "Open to", value: <Line>{NOW.openTo}</Line> },
          ]}
        />
      </Section>

      {/* Interests: a short static list, the name in serif and a few words after it. The id is the section's old name. */}
      <Section title="Interests" id="outside-class">
        <ul className="rule-t">
          {INTERESTS.map((item) => (
            <li key={item.name} className="flex rule-b flex-col gap-x-4 gap-y-1 py-4 sm:flex-row sm:flex-wrap sm:items-baseline">
              <span className="type-h3">{item.name}</span>
              {item.detail && <span className="type-small text-muted-foreground">{item.detail}</span>}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Contact" id="contact">
        <p className="max-w-measure">Email is the best way to reach me.</p>
        <ContactLinks />
      </Section>

      <NextPage href={PAGES.colophon.href} title={PAGES.colophon.title} />
    </>
  );
}
