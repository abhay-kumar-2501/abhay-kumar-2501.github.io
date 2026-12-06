import type { ReactNode } from "react";
import { DownloadSimple, EnvelopeSimple, GithubLogo, LinkedinLogo } from "@phosphor-icons/react/dist/ssr";

import { LocalTime } from "@/components/about/local-time";
import { MusicPlayer } from "@/components/about/music-player";
import { RouteSketch } from "@/components/about/route-sketch";
import { ToolLink } from "@/components/about/tool-link";
import { DefinitionList, ExternalLink, PageHeader, Prose, Section, TextLink } from "@/components/content";
import { CopyEmailButton } from "@/components/site/copy-email";
import { LiveButton } from "@/components/site/live-window";
import { NextPage } from "@/components/site/page-end";
import { Button } from "@/components/ui/button";
import { pageMetadata, pageTitle } from "@/lib/metadata";
import { EMAIL, EMAIL_HREF, GITHUB_URL, LINKEDIN_URL, LOCATION, PAGES, RESUME_BUTTON_LABEL, RESUME_PATH } from "@/lib/site";
import { toolById } from "@/lib/tools";

export const metadata = pageMetadata({
  title: pageTitle("About"),
  description:
    "About Abhay Kumar, a Penn State finance and economics student who likes questions he can test — and how to ask him one.",
  path: "/about",
});

const flightDeck = toolById("flight-deck");

/** The three open questions, verbatim from the old status board. They live on Home. */
const QUESTIONS = [
  "Is there a news-sentiment edge at intraday speed?",
  "Where do AI agents stop behaving like people?",
  "What if the AI build-out doesn’t pay off for index funds?",
];

function Line({ children }: { children: ReactNode }) {
  return <p className="max-w-measure">{children}</p>;
}

export default function Page() {
  return (
    <>
      <PageHeader
        title="About"
        lede="Hi — I’m Abhay. Thanks for reading this far. The other pages are about the work. This one is about me, and how to reach me."
      />

      <section aria-labelledby="questions-first" className="mt-16">
        <h2 id="questions-first" className="max-w-h2 type-h2">
          Questions first, then the numbers.
        </h2>
        <Prose className="mt-6">
          <p>
            I’m a double major at Penn State: finance at Smeal, economics in the College of the Liberal Arts. I like
            questions that end in a number, and I’ve learned to check the number twice. When I don’t understand
            something, I ask.
          </p>
          <p>
            Most of what I do starts with a question I can’t leave alone. Does news sentiment predict the S&amp;P 500?
            A teammate and I tested it. On 522 trading days the model had never seen, our strategy lost 12.95% while
            buy-and-hold made 47.09%. Working out why is most of the case study. Can AI agents stand in for people in
            an economics experiment? I spent a summer as a research assistant building a pricing simulation to find
            out, and revised it across 20+ trials on faculty feedback. Some questions nobody assigned. For those I
            build a small tool and put it online: <ToolLink toolId="meridian">a lookup for 970 types of business</ToolLink>,{" "}
            <ToolLink toolId="veritas">a checker for company filings</ToolLink>,{" "}
            <ToolLink toolId="tie-out">a merger-savings calculator</ToolLink>,{" "}
            <ToolLink toolId="lookthrough">a look inside index funds</ToolLink>,{" "}
            <ToolLink toolId="riverbank">a poker helper</ToolLink> and{" "}
            <ToolLink toolId="flight-deck">an aircraft-systems simulator</ToolLink>. That’s{" "}
            <TextLink href={PAGES.work.href}>six so far</TextLink>. If you find a mistake in one, I’d like to know.
          </p>
          <p>
            I also work as a senior student manager at a campus dining facility. I run shifts of 40+ people and build
            the schedule for 200+ shifts a week from demand forecasts and labor costs. It’s the most hands-on finance
            I’ve done so far. I’ve also mentored about 70 first-year students through LEAP and prepared tax returns as
            a VITA volunteer.
          </p>
        </Prose>
      </section>

      <Section title="Off the clock" id="off-the-clock">
        <DefinitionList
          className="gap-y-8"
          items={[
            {
              label: "Aviation",
              value: (
                <>
                  <Line>A lot of systems that all have to work at once. I built a simulator to understand them.</Line>
                  <div className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-3">
                    <RouteSketch />
                    {flightDeck && (
                      <LiveButton
                        request={{
                          title: flightDeck.name,
                          url: flightDeck.embed,
                          openUrl: flightDeck.open,
                          note: "A browser simulator of aircraft electrical, hydraulic, fuel and engine systems that I built. Large 3D models: give it a few seconds.",
                        }}
                        aria-label="Try Flight Deck here, in a live window"
                      >
                        Try Flight Deck
                      </LiveButton>
                    )}
                  </div>
                </>
              ),
            },
            { label: "Soccer", value: <Line>Ninety minutes of getting into position for a handful of chances.</Line> },
            {
              label: "Chipotle",
              value: <Line>Same order every time. I’ve stopped pretending I’ll try something new.</Line>,
            },
            {
              label: "The Weeknd",
              value: (
                <>
                  <Line>Press play for a few I keep going back to.</Line>
                  <MusicPlayer className="mt-4" />
                </>
              ),
            },
            {
              label: "Volunteering",
              value: (
                <Line>
                  Tax returns at VITA, weekly study groups at LEAP. An hour spent helping early tends to keep paying off.
                </Line>
              ),
            },
          ]}
        />
      </Section>

      <Section title="Currently" id="now">
        <DefinitionList
          items={[
            {
              label: "Studying",
              value: <Line>Security Analysis &amp; Portfolio Management, Game Theory, Lean Six Sigma</Line>,
            },
            {
              label: "Asking",
              value: (
                <ul className="max-w-measure space-y-1">
                  {QUESTIONS.map((q) => (
                    <li key={q}>
                      <TextLink href="/#questions">
                        {q}
                        <span className="sr-only"> (the open questions, on Home)</span>
                      </TextLink>
                    </li>
                  ))}
                </ul>
              ),
            },
            {
              label: "Based in",
              value: (
                <Line>
                  {LOCATION}
                  <LocalTime />
                </Line>
              ),
            },
            {
              label: "Open to",
              value: (
                <>
                  <Line>Opportunities in finance, consulting and research, including internships</Line>
                  <p className="mt-1 flex items-center gap-2 text-muted-foreground">
                    <span aria-hidden className="size-2 shrink-0 rounded-full bg-primary" />
                    Open to conversations and advice
                  </p>
                </>
              ),
            },
            { label: "Graduating", value: <Line>May 2028 (expected)</Line> },
          ]}
        />
      </Section>

      <section id="contact" aria-labelledby="contact-title" className="mt-section">
        <h2 id="contact-title" className="max-w-h2 type-h2">
          Ask me anything.
        </h2>
        <p className="mt-4 max-w-lede type-lede">
          Or tell me where I’m wrong: about a model, a market or this site. I’ll probably have a few questions for you
          too.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2">
          <a href={EMAIL_HREF} className="link inline-flex min-w-0 items-center gap-2 rounded-[2px] type-h3 break-all">
            <EnvelopeSimple aria-hidden className="size-5 shrink-0" />
            {EMAIL}
          </a>
          <CopyEmailButton />
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-4">
          <ExternalLink href={LINKEDIN_URL} icon={<LinkedinLogo aria-hidden className="size-4" />}>
            LinkedIn
          </ExternalLink>
          <ExternalLink href={GITHUB_URL} icon={<GithubLogo aria-hidden className="size-4" />}>
            GitHub
          </ExternalLink>
          <Button asChild>
            <a href={RESUME_PATH} download>
              <DownloadSimple aria-hidden />
              {RESUME_BUTTON_LABEL}
            </a>
          </Button>
        </div>
      </section>

      <NextPage href={PAGES.colophon.href} title={PAGES.colophon.title} />
    </>
  );
}
