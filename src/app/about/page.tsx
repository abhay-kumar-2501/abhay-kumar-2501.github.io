import { Fragment, type ReactNode } from "react";

import { DefinitionList, ExternalLink, PageHeader, Prose, Section, TextLink } from "@/components/content";
import { CopyEmailButton } from "@/components/site/copy-email";
import { NextPage } from "@/components/site/page-end";
import { ResumeLink } from "@/components/site/resume";
import { pageMetadata, pageTitle } from "@/lib/metadata";
import { EMAIL, EMAIL_HREF, GITHUB_URL, LINKEDIN_URL, LOCATION, NOW, PAGES } from "@/lib/site";
import { toolById, type ToolId } from "@/lib/tools";

export const metadata = pageMetadata({
  title: pageTitle("About"),
  description:
    "About Abhay Kumar, a Penn State finance and economics student: where he studies, what he does outside class and how to reach him.",
  path: "/about",
});

function Line({ children }: { children: ReactNode }) {
  return <p className="max-w-measure">{children}</p>;
}

/** A tool named in running text: a plain external link to the tool's own site. */
function ToolLink({ toolId, children }: { toolId: ToolId; children: string }) {
  const tool = toolById(toolId);
  if (!tool) return <>{children}</>;
  return <ExternalLink href={tool.open}>{children}</ExternalLink>;
}

const FLIGHT_DECK = toolById("flight-deck");

export default function Page() {
  return (
    <>
      {/* Portrait slot: when a photo is supplied, place it beside the header (columns 9-12, 4:5). Nothing is rendered until then. */}
      <PageHeader title="About" lede="Where I study, what I do outside class, and how to reach me." />

      <Section title="Background" id="background">
        <Prose>
          <p>
            I&apos;m a double major at Penn State: finance at Smeal, economics in the College of the Liberal Arts. I like
            work that ends in a number I can check twice: a backtest, a company filing, a staff schedule.
          </p>
          <p>
            In a class project, a teammate and I tested whether news sentiment predicts the S&amp;P 500. On 522 trading
            days the model had never seen, our strategy lost 12.95% while buy and hold made 47.09%. Working out why is
            most of the case study. Over the summer I was a research assistant at Smeal, building a pricing simulation
            with AI agents in the participants&apos; seats, and I revised it across 20+ trials on faculty feedback. On my
            own I build small tools and put them online:{" "}
            <ToolLink toolId="meridian">a lookup for 970 types of business</ToolLink>,{" "}
            <ToolLink toolId="veritas">a checker for company filings</ToolLink>,{" "}
            <ToolLink toolId="tie-out">a merger-savings calculator</ToolLink>,{" "}
            <ToolLink toolId="lookthrough">a look inside index funds</ToolLink>,{" "}
            <ToolLink toolId="riverbank">a poker helper</ToolLink> and{" "}
            <ToolLink toolId="flight-deck">an aircraft-systems simulator</ToolLink>. That&apos;s{" "}
            <TextLink href={`${PAGES.work.href}#tools`}>six so far</TextLink>.
          </p>
          <p>
            I also work as a senior student manager at a campus dining facility. I run shifts of 40+ people and build
            the schedule for 200+ shifts a week from demand forecasts and labor costs. It&apos;s the most hands-on finance
            I&apos;ve done so far. I&apos;ve also mentored about 70 first-year students through LEAP and prepared tax returns as
            a VITA volunteer.
          </p>
        </Prose>
      </Section>

      <Section title="Outside class" id="off-the-clock">
        <DefinitionList
          className="gap-y-8"
          items={[
            {
              label: "Aviation",
              value: (
                <>
                  <Line>Aircraft systems interest me; I built a simulator to understand them.</Line>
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
            { label: "Soccer", value: <Line>I play and watch it.</Line> },
            {
              label: "The Weeknd",
              value: (
                <Line>
                  These are a few songs I keep going back to: Open Hearts, Secrets, Less Than Zero, Scared To Live and
                  Montreal.
                </Line>
              ),
            },
            {
              label: "Volunteering",
              value: (
                <Line>I prepare tax returns at VITA and run weekly study groups at LEAP.</Line>
              ),
            },
          ]}
        />
      </Section>

      {/* "Currently" reads NOW from @/lib/site, the same source as the header status line. */}
      <Section title="Currently" id="now">
        <DefinitionList
          items={[
            {
              label: "Studying",
              value: (
                <Line>
                  {NOW.studying.map((course, i) => (
                    <Fragment key={course}>
                      {i > 0 && ", "}
                      <span className="whitespace-nowrap">{course}</span>
                    </Fragment>
                  ))}
                </Line>
              ),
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
        <p className="max-w-lede type-lede">Email is the best way to reach me.</p>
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
