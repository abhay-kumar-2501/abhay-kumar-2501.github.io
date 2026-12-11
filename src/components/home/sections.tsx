import { ExternalLink } from "@/components/content/links";
import { Section } from "@/components/content/section";
import { CaseList } from "@/components/work/case-list";
import { CASE_SUMMARY_BEFORE_ANSWER, GUESS } from "./guess-content";
import { AnswerGate } from "./answer-gate";
import { FanGuides, FanMarks, HISTORY, SIM_BAR } from "./fan-chrome";
import { FanExplorer } from "./fan-explorer";

/**
 * Work's first section, the research (the two case studies) as citation-style rows (id `case-studies`, the
 * section's old name, kept for old links). The strategy guess sits further down the page and asks for the sentiment
 * study's result, so this row's summary leaves out the holdout figures until the visitor has made or skipped the
 * call (AnswerGate).
 */
export function CaseStudies() {
  return (
    <Section id="case-studies" title="Research">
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
 * "How the fan works" (id `fan`, Work's last section): the simulation behind the futures in the Home knot explained in plain
 * words, then the full tool (FanExplorer: the simulation run in view, with reading, following, the density bar, its
 * button and the check rows against history), a text legend for the reference lines, history's extremes and the
 * source. The figures come from the data.
 */
export function FanSection() {
  const money = (v: number) => `$${v.toFixed(2)}`;
  const count = HISTORY.count.toLocaleString("en-US");
  return (
    <Section title="How the fan works" id="fan">
      <div className="max-w-measure space-y-4">
        <p>
          The futures in the drawing on the home page come from this simulation. Each line follows $1 invested in U.S. stocks
          for 20 years, with dividends reinvested and inflation taken out.
        </p>
        <p>
          I build each run from history. There are {HISTORY.years} calendar years of returns from 1871 to 2025. A run
          picks 20 of them at random, puts them in a row and follows $1 through them. The same year can be picked more
          than once. When the chart comes into view, your browser makes 10,000 runs. It draws the first 600 as they are
          made and counts the rest, and the bar at its right edge shows where every run ended.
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
          bar={SIM_BAR}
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
