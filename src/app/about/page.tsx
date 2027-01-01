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
    "About Abhay Kumar, a Penn State finance and economics student: why he chose finance, his work in campus dining, his interests and what's next.",
  path: "/about",
});

function Line({ children }: { children: ReactNode }) {
  return <p className="max-w-measure">{children}</p>;
}

export default function Page() {
  return (
    <>
      {/* Portrait slot: when a photo is supplied, place it beside the header (columns 9-12, 4:5). Nothing is rendered until then. */}
      <PageHeader title="About" lede="I grew up in India and came to Penn State to study finance and economics. This page has a bit more about me than my résumé does." />

      <Section title="Background" id="background">
        <Prose>
          <p>
            I came to the U.S. to study finance and economics together, alongside people from all over the world. I picked Penn State for its business program and its school spirit. It also helped that blue is my favorite color.
          </p>
          <p>Now I study finance at the Smeal College of Business and economics in the College of the Liberal Arts.</p>
        </Prose>
      </Section>

      <Section title="Why finance" id="markets">
        <Prose>
          <p>
            What draws me to markets is that they never sit still. A lecture I once watched online put it well by comparing finance with physics. In physics, if you drop a ball, it falls the same way every time. In markets, once people start using a pattern, the pattern changes, and you have to adapt again. That&apos;s the part that keeps me interested, and it&apos;s why I chose finance and economics.
          </p>
          <p>
            It&apos;s also why I test my ideas before I trust them. If markets keep changing, an idea has to hold up on data it hasn&apos;t seen yet.
          </p>
        </Prose>
      </Section>

      <Section title="At work" id="dining">
        <Prose>
          <p>
            I manage shifts in campus dining, and the part I enjoy most is the people. In one shift I might talk with someone having a rough day, someone in a hurry and someone who wants things done just so. Working out how to talk with each of them keeps the job interesting. It&apos;s a lot like markets: read what&apos;s in front of you and adjust.
          </p>
        </Prose>
      </Section>

      {/* Interests, in the résumé's order and naming. The id is the section's old name. */}
      <Section title="Interests" id="outside-class">
        <DefinitionList
          items={[
            {
              label: "Aviation",
              value: (
                <Line>
                  I&apos;ve loved planes since I was a kid. As a teenager I opened Flightradar24 whenever one flew over. At airports I still walk the whole terminal to see which aircraft are at the gates.
                </Line>
              ),
            },
            {
              label: "The Weeknd",
              value: (
                <Line>
                  I found The Weeknd during lockdown through &quot;Blinding Lights,&quot; then went through every album. I like how each record picks up where the last one left off, and the ideas he puts into his music and his shows.
                </Line>
              ),
            },
            {
              label: "Chipotle",
              value: (
                <Line>
                  Chipotle is right across the street from campus, so it&apos;s become my usual stop between classes. My order: light white rice, double chicken, both beans, fajita veggies, extra corn and extra cheese.
                </Line>
              ),
            },
            {
              label: "Soccer",
              value: (
                <Line>
                  I played soccer growing up and through high school. I play center midfield for fun and follow Real Madrid. I started watching for Cristiano Ronaldo and stayed for the late comebacks, like Sergio Ramos&apos;s header in the 2014 final. They taught me that it isn&apos;t over until it&apos;s over.
                </Line>
              ),
            },
          ]}
        />
      </Section>

      <Section title="What's next" id="next">
        <Prose>
          <p>
            I&apos;m still working out where to start. Markets and wealth management interest me, and so does consulting: management, economic and litigation work. Longer term, I&apos;d like to work in venture capital and, one day, help build something that lasts and gives people good jobs.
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

      <Section title="Contact" id="contact">
        <p className="max-w-measure">Email is the best way to reach me.</p>
        <ContactLinks />
      </Section>

      <NextPage href={PAGES.colophon.href} title={PAGES.colophon.title} />
    </>
  );
}
