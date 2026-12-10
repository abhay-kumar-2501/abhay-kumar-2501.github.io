import { type ReactNode } from "react";

import { DefinitionList, ExternalLink, PageHeader, Prose, Section, TextLink } from "@/components/content";
import { CopyEmailButton } from "@/components/site/copy-email";
import { NextPage } from "@/components/site/page-end";
import { ResumeLink } from "@/components/site/resume";
import { pageMetadata, pageTitle } from "@/lib/metadata";
import { CASES, EMAIL, EMAIL_HREF, GITHUB_URL, LINKEDIN_URL, LOCATION, NOW, PAGES, formatMetaDate } from "@/lib/site";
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
            In a class project, a teammate and I tested whether news sentiment predicts the S&amp;P 500. On 522 trading
            days the model had never seen, our strategy lost 12.95% while buy and hold made 47.09%. Working out why is
            most of <TextLink href={CASES[0].href}>the case study</TextLink>. Over the summer I was a research assistant at
            Smeal, where I replicated a published adverse-selection experiment with four AI agents as the sellers and
            revised the design over 20+ trials after faculty feedback. On my own I build small tools and put them online. There are six so far, from a market lookup to a poker helper,
            and they&apos;re all on the <TextLink href={`${PAGES.work.href}#tools`}>Work page</TextLink>.
          </p>
          <p>
            I also work as a senior student manager at a campus dining facility with about 250 staff. I direct 40+
            employees per shift and build the schedules for 200+ weekly shifts from demand forecasts and cost analysis.
            It&apos;s the most hands-on finance I&apos;ve done so far. I&apos;ve also mentored about 70 first-year students
            through LEAP and prepared tax returns as a Volunteer Income Tax Assistance (VITA) volunteer.
          </p>
        </Prose>
      </Section>

      <Section title="Outside class" id="outside-class">
        <DefinitionList
          className="gap-y-8"
          items={[
            {
              label: "Aviation",
              value: (
                <>
                  <Line>I wanted to understand how aircraft systems work, so I built Flight Deck, a simulator of them.</Line>
                  {FLIGHT_DECK && (
                    <p className="mt-2 type-small">
                      <ExternalLink href={FLIGHT_DECK.open}>
                        Open site<span className="sr-only">: {FLIGHT_DECK.name}</span>
                      </ExternalLink>
                    </p>
                  )}
                </>
              ),
            },
            {
              label: "Soccer",
              value: <Line>I play center midfield for fun and follow Real Madrid.</Line>,
            },
            {
              label: "The Weeknd",
              value: (
                <Line>
                  A few songs I keep going back to: Open Hearts, Secrets, Less Than Zero, Scared To Live and
                  Montreal.
                </Line>
              ),
            },
          ]}
        />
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
            { label: "Graduating", value: <Line>May 2028 (expected)</Line> },
          ]}
        />
      </Section>

      <Section title="Contact" id="contact">
        <p className="max-w-measure">Email is the best way to reach me.</p>
        <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2">
          <a href={EMAIL_HREF} className="link min-w-0 rounded-[2px] type-h3 break-all">
            {EMAIL}
          </a>
          <CopyEmailButton />
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-4">
          <ExternalLink href={LINKEDIN_URL}>LinkedIn</ExternalLink>
          <ExternalLink href={GITHUB_URL}>GitHub</ExternalLink>
          <ResumeLink />
        </div>
      </Section>

      <NextPage href={PAGES.colophon.href} title={PAGES.colophon.title} />
    </>
  );
}
