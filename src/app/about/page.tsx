import { Fragment, type ReactNode } from "react";

import { MusicPlayer } from "@/components/about/music-player";
import { ToolLink } from "@/components/about/tool-link";
import { DefinitionList, ExternalLink, PageHeader, Prose, Section, TextLink } from "@/components/content";
import { CopyEmailButton } from "@/components/site/copy-email";
import { TryToolButton } from "@/components/site/live-window";
import { NextPage } from "@/components/site/page-end";
import { ResumeLink } from "@/components/site/resume";
import { pageMetadata, pageTitle } from "@/lib/metadata";
import { EMAIL, EMAIL_HREF, GITHUB_URL, LINKEDIN_URL, LOCATION, NOW, PAGES, QUESTIONS } from "@/lib/site";

export const metadata = pageMetadata({
  title: pageTitle("About"),
  description:
    "About Abhay Kumar, a Penn State finance and economics student who likes testable questions: where he studies, what he does outside class and how to reach him.",
  path: "/about",
});

function Line({ children }: { children: ReactNode }) {
  return <p className="max-w-measure">{children}</p>;
}

export default function Page() {
  return (
    <>
      {/* Portrait slot: when a photo is supplied, place it beside the header (columns 9-12, 4:5). Nothing is rendered until then. */}
      <PageHeader title="About" lede="Where I study, what I do outside class, and how to reach me." />

      <Section title="Background" id="questions-first">
        <Prose>
          <p>
            I&apos;m a double major at Penn State: finance at Smeal, economics in the College of the Liberal Arts. I like
            questions that end in a number, and I&apos;ve learned to check the number twice. When I don&apos;t understand
            something, I ask.
          </p>
          <p>
            Most of what I do starts with a question I can&apos;t leave alone. Does news sentiment predict the S&amp;P 500?
            A teammate and I tested it. On 522 trading days the model had never seen, our strategy lost 12.95% while
            buy and hold made 47.09%. Working out why is most of the case study. Can AI agents stand in for people in
            an economics experiment? I spent a summer as a research assistant building a pricing simulation to find
            out, and revised it across 20+ trials on faculty feedback. Some questions nobody assigned. For those I
            build a small tool and put it online: <ToolLink toolId="meridian">a lookup for 970 types of business</ToolLink>,{" "}
            <ToolLink toolId="veritas">a checker for company filings</ToolLink>,{" "}
            <ToolLink toolId="tie-out">a merger-savings calculator</ToolLink>,{" "}
            <ToolLink toolId="lookthrough">a look inside index funds</ToolLink>,{" "}
            <ToolLink toolId="riverbank">a poker helper</ToolLink> and{" "}
            <ToolLink toolId="flight-deck">an aircraft-systems simulator</ToolLink>. That&apos;s{" "}
            <TextLink href={PAGES.work.href}>six so far</TextLink>. If you find a mistake in one, I&apos;d like to know.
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
                  <div className="mt-4">
                    <TryToolButton toolId="flight-deck" />
                  </div>
                </>
              ),
            },
            { label: "Soccer", value: <Line>I play and watch it.</Line> },
            {
              label: "The Weeknd",
              value: (
                <>
                  <Line>These are a few songs I keep going back to.</Line>
                  <MusicPlayer className="mt-4" />
                </>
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

      {/* "Currently" reads NOW and QUESTIONS from @/lib/site, the same source as the header status line. */}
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
              label: "Asking",
              value: (
                <ul className="max-w-measure space-y-4">
                  {QUESTIONS.map((q) => (
                    <li key={q.text}>
                      <p>{q.text}</p>
                      <p className="mt-1 type-small">
                        <TextLink href={q.href} aria-label={`Where it came from, for the question ${q.text}`}>
                          Where it came from
                        </TextLink>
                      </p>
                    </li>
                  ))}
                </ul>
              ),
            },
            {
              label: "Based in",
              value: <Line>{LOCATION}</Line>,
            },
            {
              label: "Open to",
              value: (
                <>
                  <Line>Opportunities in finance, consulting and research, including internships</Line>
                  <p className="mt-1 max-w-measure text-muted-foreground">I&apos;m also open to conversations and advice.</p>
                </>
              ),
            },
            { label: "Graduating", value: <Line>May 2028 (expected)</Line> },
          ]}
        />
      </Section>

      <Section title="Contact" id="contact">
        <p className="max-w-lede type-lede">
          Questions are welcome, and so are corrections to a model, a market view or this site.
        </p>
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
