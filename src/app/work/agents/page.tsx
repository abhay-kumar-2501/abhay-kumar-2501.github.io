import { AGENT_NOTES, agentNote } from "@/components/agents/notes";
import {
  ChapterLayout,
  ChapterWide,
  DefinitionList,
  FootnoteList,
  FootnoteRef,
  PageHeader,
  Prose,
  TextLink,
} from "@/components/content";
import { CasePager } from "@/components/site/page-end";
import { pageMetadata, pageTitle } from "@/lib/metadata";
import { EMAIL_HREF } from "@/lib/site";

export const metadata = pageMetadata({
  title: pageTitle("Agents at Market"),
  description:
    "As a research assistant at Penn State Smeal, I built a Python pricing simulation in which four AI agents replicate a human-participant economics experiment.",
  path: "/work/agents",
});

/** The old seven-step method stepper, read as a list (plan: no set pieces). */
const METHOD = [
  {
    title: "The original",
    text: "It starts with an experiment that has already been run with people. Participants set prices and make offers, and they don't all know the same things. The job is to reproduce that setting, not to improve on it.",
  },
  {
    title: "Write the rules",
    text: "The pricing and market rules go into Python: what each seat sees, what counts as a valid offer, and how offers become a price. People fill gaps in instructions sensibly; code needs every one written down.",
  },
  {
    title: "Seat four agents",
    text: "Four AI agents take the participants' seats. Each one is told only what its seat would know, which is where the information asymmetry comes in.",
  },
  {
    title: "Run the rounds",
    text: "Each round, every agent sends an offer and the rules turn the offers into a price. A trial is a full run of the market under one version of the rules.",
  },
  {
    title: "Analyze the results",
    text: "After each trial I analyze the results: what the agents did, and the prices that came out.",
  },
  {
    title: "Review and revise",
    text: "The results go to faculty, the rules get revised, and the market runs again. That loop, from the rules to the review and back, ran many times.",
  },
  {
    title: "Compare with people",
    text: "The question underneath all of it: where do AI agents behave like the people they stand in for, and where don't they? It is still open.",
  },
];

const LESSONS = [
  {
    title: "Fair rules were the hard part.",
    text: (
      <>
        Every pricing and market rule is a decision about what the market rewards. When a rule is loose, it shows up in
        the results before it shows up in the code.
      </>
    ),
  },
  {
    title: "Replicating it forced precision.",
    text: (
      <>
        Human participants read instructions and fill gaps sensibly. A simulation can&apos;t. Rebuilding the experiment meant
        writing down assumptions people never have to state: who sees what, when, and what counts as a valid offer.
      </>
    ),
  },
  {
    title: "Feedback came in rounds.",
    text: (
      <>
        Results went to faculty; revised rules came back. Across the trials,
        <FootnoteRef n={2} note={agentNote(2)} /> the design got better one revision at a time, not from one good idea.
        It was slower, and more honest about what changed.
      </>
    ),
  },
];

const mail = `${EMAIL_HREF}?subject=${encodeURIComponent("Comparing notes: AI agents in a pricing experiment")}`;

export default function Page() {
  return (
    <>
      <PageHeader
        title="Agents at Market"
        back={{ href: "/work", label: "Work" }}
        lede="What happens when the participants in an economics experiment are AI agents?"
        meta="Research, Smeal College of Business, May to Aug 2026"
      >
        <DefinitionList
          items={[
            { label: "Role", value: "Research assistant, Smeal College of Business, Penn State" },
            { label: "Timeline", value: "May to Aug 2026" },
            { label: "Tools", value: "Python, LLM agents" },
            { label: "Scope", value: "4 agents, 20+ trials" },
          ]}
        />
      </PageHeader>

      <p className="mt-12 max-w-measure type-lede">
        The study isn&apos;t mine to publish, so this page has no results. It covers what I built, how I tested it and what I
        learned.
      </p>

      <ChapterLayout id="ag-setup" title="The setup">
        <Prose>
          <p>
            Economics experiments usually run on people. Participants set prices, make offers and react to what they
            know, and to what they don&apos;t. Over the summer my job was to rebuild one of those experiments with AI agents
            sitting in the participants&apos; seats.
          </p>
          <p>
            I wrote the simulation in Python: four AI agents, a market, and the pricing and market rules that decide what
            each agent sees and how offers become a price. Not every participant knows the same things. Economists call
            that <em>information asymmetry</em>,<FootnoteRef n={1} note={agentNote(1)} /> and it&apos;s the condition the
            agents&apos; decisions are evaluated under.
          </p>
          <p>Then I ran it, analyzed the results, took them to faculty and revised the rules. Then I did it again.</p>
        </Prose>
      </ChapterLayout>

      <ChapterLayout id="ag-method" title="Method">
        <ChapterWide className="mt-0">
          <ol className="max-w-measure divide-y divide-border border-y border-border">
            {METHOD.map((m, i) => (
              <li key={m.title} className="py-6">
                <h3 className="type-h4">
                  {i + 1}. {m.title}
                </h3>
                <p className="mt-2">{m.text}</p>
              </li>
            ))}
          </ol>
        </ChapterWide>
      </ChapterLayout>

      <ChapterLayout id="ag-learn" title="What I learned">
        <ol className="flex flex-col gap-8">
          {LESSONS.map((l) => (
            <li key={l.title}>
              <h3 className="type-h4">{l.title}</h3>
              <p className="mt-2 max-w-measure">{l.text}</p>
            </li>
          ))}
        </ol>
      </ChapterLayout>

      <p className="mt-12 max-w-measure">
        <a className="link rounded-[2px]" href={mail}>
          If you&apos;ve run something similar, I&apos;d like to compare notes.
        </a>{" "}
        It&apos;s one of my <TextLink href="/#asking">open questions</TextLink>.
      </p>

      <section aria-labelledby="notes-h" className="mt-section">
        <h2 id="notes-h" className="type-h3">
          Notes
        </h2>
        <FootnoteList className="mt-6" notes={AGENT_NOTES.map((n) => ({ note: n }))} />
      </section>

      <CasePager prev={{ href: "/work/sentiment", title: "Reading the News" }} />
    </>
  );
}
