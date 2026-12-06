import { AGENT_NOTES, agentNote } from "@/components/agents/notes";
import { Playground } from "@/components/agents/playground";
import {
  ChapterLayout,
  ChapterWide,
  DefinitionList,
  FactRow,
  FootnoteList,
  FootnoteRef,
  PageHeader,
  Prose,
  Row,
  RowList,
  Section,
  TextLink,
} from "@/components/content";
import { CasePager } from "@/components/site/page-end";
import { pageMetadata } from "@/lib/metadata";
import { EMAIL_HREF } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Agents at Market — Abhay Kumar",
  description:
    "Case 02.2: as an undergraduate research assistant at Penn State Smeal, I built a Python pricing simulation in which four AI agents replicate a human-participant economics experiment.",
  path: "/work/agents",
});

/** The old seven-step method stepper, read as a list (plan: no set pieces). */
const METHOD = [
  {
    title: "The original",
    text: "It starts with an experiment that has already been run with people. Participants set prices and make offers, and they don’t all know the same things. The job is to reproduce that setting, not to improve on it.",
  },
  {
    title: "Write the rules",
    text: "The pricing and market rules go into Python: what each seat sees, what counts as a valid offer, and how offers become a price. People fill gaps in instructions sensibly; code needs every one written down.",
  },
  {
    title: "Seat four agents",
    text: "Four AI agents take the participants’ seats. Each one is told only what its seat would know, which is where the information asymmetry comes in.",
  },
  {
    title: "Run the rounds",
    text: "Each round, every agent sends an offer and the rules turn the offers into a price. A trial is a full run of the market under one version of the rules.",
    link: <TextLink href="#ag-play">Try a toy version</TextLink>,
  },
  {
    title: "Analyze the results",
    text: "After each trial I analyze the results: what the agents did, and the prices that came out.",
  },
  {
    title: "Review and revise",
    text: "The results go to faculty, the rules get revised, and the market runs again. That loop, from the rules to the review and back, ran across 20+ trials.",
  },
  {
    title: "Compare with people",
    text: "The question underneath all of it: where do AI agents behave like the people they stand in for, and where don’t they? I don’t have that answer yet.",
    tag: "Open question",
  },
];

const LESSONS = [
  {
    title: "Fair rules are the hard part.",
    text: (
      <>
        Every pricing and market rule is a decision about what the market rewards. When a rule is loose, it shows up in
        the results before it shows up in the code.
      </>
    ),
  },
  {
    title: "Replication forces precision.",
    text: (
      <>
        Human participants read instructions and fill gaps sensibly. A simulation can’t. Rebuilding the experiment meant
        writing down assumptions people never have to state: who sees what, when, and what counts as a valid offer.
      </>
    ),
  },
  {
    title: "Feedback is a loop, not a checkpoint.",
    text: (
      <>
        Results went to faculty; revised rules came back. Over 20+ trials,
        <FootnoteRef n={3} note={agentNote(3)} /> the design got better one revision at a time, not from one good idea.
        That’s slower, and more honest.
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
        meta="Research, Smeal College of Business, May–Aug 2026"
      >
        <DefinitionList
          items={[
            { label: "Role", value: "Undergraduate Research Assistant, Smeal College of Business, Penn State" },
            { label: "Timeline", value: "May–Aug 2026" },
            { label: "Tools", value: "Python, LLM agents" },
            { label: "Scope", value: "4 agents, 20+ trials" },
          ]}
        />
      </PageHeader>

      <p className="mt-12 max-w-measure type-lede">
        The study isn’t mine to publish, so there are no results here. What I can show is what I built, how I tested it,
        and what I learned.
      </p>

      <ChapterLayout id="ag-setup" title="The setup" sub="Same experiment. Different participants.">
        <Prose>
          <p>
            Economics experiments usually run on people. Participants set prices, make offers and react to what they
            know — and to what they don’t. Over the summer my job was to rebuild one of those experiments with AI agents
            sitting in the participants’ seats.
          </p>
          <p>
            I wrote the simulation in Python: four AI agents, a market, and the pricing and market rules that decide what
            each agent sees and how offers become a price. Not every participant knows the same things. Economists call
            that <em>information asymmetry</em>,<FootnoteRef n={1} note={agentNote(1)} /> and it’s the condition the
            agents’ decisions are evaluated under.
          </p>
          <p>Then I ran it, analyzed the results, took them to faculty and revised the rules. Then I did it again.</p>
        </Prose>
        <FactRow
          className="mt-12"
          items={[
            { value: "4", label: "AI agents" },
            { value: "1", label: "Human experiment, replicated" },
            { value: "20+", label: "Trials" },
          ]}
        />
      </ChapterLayout>

      <ChapterLayout id="ag-method" title="Method" sub="From a human experiment to four agents, in seven steps.">
        <ChapterWide className="mt-0">
          <ol className="divide-y divide-border border-y border-border">
            {METHOD.map((m, i) => (
              <li key={m.title} className="grid gap-x-6 gap-y-2 py-6 md:grid-cols-[10rem_minmax(0,1fr)]">
                <p className="type-small text-muted-foreground">
                  Step {i + 1}
                  {m.tag ? `, ${m.tag}` : ""}
                </p>
                <div>
                  <h3 className="type-h4">{m.title}</h3>
                  <p className="mt-2 max-w-measure">{m.text}</p>
                  {m.link && <p className="mt-2">{m.link}</p>}
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-4 max-w-measure text-muted-foreground">
            Steps 2 to 6 are a loop: revise the rules, run again. It ran across 20+ trials.
          </p>
        </ChapterWide>
      </ChapterLayout>

      <ChapterLayout
        id="ag-play-sec"
        title="Market playground"
        sub="A toy version you can run."
      >
        <Prose>
          <p>
            Widen the gap and watch the price drift. A1 and A2 see a hidden
            value clearly. A3 and A4 start in the fog, so they lean on the last price instead. Move any agent into or out
            of the fog and see what it does to the price. Each round, every agent sends an offer; the rules turn those
            offers into a price.
            <FootnoteRef n={2} note={agentNote(2)} />
          </p>
        </Prose>
        <ChapterWide>
          <Playground />
        </ChapterWide>
      </ChapterLayout>

      <ChapterLayout id="ag-learn" title="What I learned" sub="Lessons from the rulebook.">
        <ol className="flex flex-col gap-8">
          {LESSONS.map((l) => (
            <li key={l.title}>
              <h3 className="type-h4">{l.title}</h3>
              <p className="mt-2 max-w-measure">{l.text}</p>
            </li>
          ))}
        </ol>
      </ChapterLayout>

      <blockquote className="mt-section">
        <p className="max-w-[30ch] type-h2 text-balance">
          Putting AI agents into a human experiment doesn’t remove the assumptions. It makes you write every one of them
          down.
        </p>
        <footer className="mt-3 type-small text-muted-foreground">On rebuilding the experiment</footer>
      </blockquote>

      <Section title="Takeaways" sub="The short version." id="ag-take">
        <RowList>
          <Row title="Built">
            <p className="max-w-measure">
              A Python pricing simulation in which four AI agents replicate a human-participant economics experiment.
            </p>
          </Row>
          <Row title="Implemented">
            <p className="max-w-measure">
              The pricing and market rules used to evaluate AI-agent decisions under information asymmetry.
            </p>
          </Row>
          <Row title="Iterated">
            <p className="max-w-measure">
              Analyzed trial results and revised the rules across 20+ trials after faculty feedback.
            </p>
          </Row>
          <Row title="Kept">
            <p className="max-w-measure">A habit: treat the rules as part of the model, and expect to rewrite them.</p>
          </Row>
          <Row title="Still asking">
            <p className="max-w-measure">
              Where do AI agents behave like the people they stand in for, and where don’t they? I don’t have that answer
              yet.
              <FootnoteRef n={4} note={agentNote(4)} />{" "}
              <a className="link rounded-[2px]" href={mail}>
                If you’ve run something similar, I’d like to compare notes.
              </a>
            </p>
            <p className="mt-2">
              <TextLink href="/#asking">It’s on my list of open questions</TextLink>
            </p>
          </Row>
        </RowList>
      </Section>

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
