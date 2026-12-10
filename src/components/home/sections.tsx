import { ExternalLink, TextLink } from "@/components/content/links";
import { ContactLinks } from "@/components/site/contact";
import { TitleWithYear } from "@/components/content/rows";
import { Section } from "@/components/content/section";
import { CaseList } from "@/components/work/case-list";
import { TOOLS } from "@/lib/tools";
import { CASE_SUMMARY_BEFORE_ANSWER, GUESS } from "./guess-content";
import { AnswerGate } from "./answer-gate";
import { BackgroundCandles } from "./background-candles";
import { FanGuides, FanMarks, HISTORY } from "./fan-chrome";
import { FanExplorer } from "./fan-explorer";

/**
 * The research (the two case studies), the same citation-style list as on Work. The sentiment row sits just under the strategy guess, so on Home its
 * summary leaves out the holdout figures until the visitor has made or skipped the call (AnswerGate).
 */
export function CaseStudies() {
  return (
    <Section title="Research">
      <CaseList
        summary={(item, standard) =>
          item.href === GUESS.link.href ? (
            <AnswerGate before={<p>{CASE_SUMMARY_BEFORE_ANSWER}</p>} after={standard} />
          ) : (
            standard
          )
        }
      />
    </Section>
  );
}

/**
 * The top four tools (rank order from @/lib/tools) as a 2x2 text grid from 768px: name and year, the one sentence, "Open site". Under it a
 * link to all six on Work. The detail lines, load notes and source links stay on Work.
 */
export function Tools() {
  return (
    <Section title="Tools">
      <ul className="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2">
        {TOOLS.slice(0, 4).map((tool) => {
          return (
            <li key={tool.id} className="min-w-0 max-w-measure">
              <h3>
                <TitleWithYear title={tool.name} year={tool.year} />
              </h3>
              <p className="mt-1">{tool.sentence}</p>
              <p className="mt-2 type-small">
                <ExternalLink href={tool.open}>
                  Open site<span className="sr-only">: {tool.name}</span>
                </ExternalLink>
              </p>
            </li>
          );
        })}
      </ul>
      <p className="mt-8 type-small">
        <TextLink href="/work#tools">See all six tools</TextLink>
      </p>
    </Section>
  );
}

/**
 * "How the fan works" (id `fan`, last before Contact): the hero's fan explained in plain words, then the full tool
 * (FanExplorer: a second view of the same simulation with reading, following, Pause and the check rows against
 * history), a text legend for the reference lines, history's extremes and the source. The figures come from the data.
 */
export function FanSection() {
  const money = (v: number) => `$${v.toFixed(2)}`;
  const count = HISTORY.count.toLocaleString("en-US");
  return (
    <Section title="How the fan works" id="fan">
      <div className="max-w-measure space-y-4">
        <p>
          The chart at the top of this page is a simulation. Each line follows $1 invested in U.S. stocks for 20 years,
          with dividends reinvested and inflation taken out.
        </p>
        <p>
          I build each run from history. There are {HISTORY.years} calendar years of returns from 1871 to 2026. A run
          picks 20 of them at random, puts them in a row and follows $1 through them. The same year can be picked more
          than once. The page starts with 10,000 runs and adds one every 20 seconds. The chart draws the latest 600, and
          the bar at its right edge counts where every run so far ended.
        </p>
        <p>
          The simulation shuffles the years, so it cannot know that a bad decade is sometimes followed by a good one.
          The check below compares it with what happened in every 20-year stretch since 1871.
        </p>
      </div>
      <figure className="mt-8">
        <FanExplorer
          chrome={
            <>
              <FanGuides />
              <FanMarks />
            </>
          }
          history={{ historyMedian: HISTORY.median, historyCount: HISTORY.count }}
        />
        <figcaption className="mt-4 max-w-measure space-y-1 type-caption text-subtle">
          <p>
            Dashed: the middle of the {count} historical 20-year stretches. Dotted: the range that held half of them, and the
            range that held 9 in 10.
          </p>
          <p>
            In history the lowest 20-year result was {money(HISTORY.low)} and the highest was {money(HISTORY.high)}.
          </p>
          <p>
            <ExternalLink href="https://shillerdata.com/" tone="nav">
              Source: Robert Shiller, monthly U.S. stock prices, dividends and consumer prices since 1871
            </ExternalLink>
          </p>
        </figcaption>
      </figure>
    </Section>
  );
}

/**
 * Home's close: one plain invitation, then the address with Copy email, LinkedIn, GitHub and Résumé (PDF). The
 * page's only invitation (the hero states facts, the fact table lists the address without asking). Behind it, the
 * background candles (background-candles*.tsx): from 1024px in the empty space right of the 34rem text column, below
 * that in a 112px band under the links; never under text.
 */
export function Contact() {
  return (
    <Section title="Contact" id="contact" className="relative isolate pb-[240px] lg:pb-0">
      <p className="max-w-measure">
        If any of this interests you, or you&apos;d just like to talk, email me.
      </p>
      <ContactLinks />
      <BackgroundCandles />
    </Section>
  );
}
