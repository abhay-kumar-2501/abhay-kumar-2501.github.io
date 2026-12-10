import { ChapterLayout, ChapterWide } from "@/components/content/chapter";
import { DefinitionList } from "@/components/content/definition-list";
import { PageHeader } from "@/components/content/page-header";
import { Prose } from "@/components/content/prose";
import { CasePager } from "@/components/site/page-end";
import { pageMetadata, pageTitle } from "@/lib/metadata";
import { EMAIL_HREF } from "@/lib/site";

export const metadata = pageMetadata({
  title: pageTitle("AI Agents in a Pricing Experiment"),
  description:
    "As an undergraduate research assistant at Smeal, Abhay Kumar replicated a published adverse-selection experiment in Python, with four AI agents as the sellers.",
  path: "/work/agents",
  type: "article",
});

/** The old seven-step method stepper, read as a list (plan: no set pieces). */
const METHOD = [
  {
    title: "Start from the original",
    text: "It starts with a published adverse-selection experiment that has already been run with people. Participants set prices and make offers, and they don't all know the same things. The job is to reproduce that setting, not to improve on it.",
  },
  {
    title: "Implement the rules",
    text: "I implemented the pricing and market rules in Python: what each participant sees, what counts as a valid offer, and how offers become a price.",
  },
  {
    title: "Assign four AI agents as sellers",
    text: "Four AI agents play the sellers. Each one is told only what a seller in that role would know, which is where the information asymmetry comes in.",
  },
  {
    title: "Run the rounds",
    text: "Each round, every agent sends an offer and the rules turn the offers into a price. A trial is a full run of the market under one version of the rules.",
  },
  {
    title: "Analyze the results",
    text: "After each trial I look at what the agents did and the prices that came out.",
  },
  {
    title: "Review and revise",
    text: "The results go to faculty, the rules get revised, and the market runs again. That cycle repeated over 20+ trials.",
  },
  {
    title: "Compare with people",
    text: "The point of all of it is to see where AI agents behave like the people they stand in for, and where they don't. That comparison isn't finished yet.",
  },
];

const LESSONS = [
  {
    title: "Setting the rules",
    text: (
      <>
        This was the hardest part. Every pricing and market rule is a decision about what the market rewards, and a
        loosely defined rule usually showed up as odd results before I found it in the code.
      </>
    ),
  },
  {
    title: "Replicating a human experiment",
    text: (
      <>
        Human participants read instructions and fill gaps sensibly. A simulation can&apos;t. Rebuilding the experiment meant
        writing down assumptions people never have to state: who sees what, when, and what counts as a valid offer.
      </>
    ),
  },
  {
    title: "Faculty feedback",
    text: (
      <>
        The design improved one revision at a time. It was slow, but each revision made clear what had changed.
      </>
    ),
  },
];

const mail = `${EMAIL_HREF}?subject=${encodeURIComponent("AI agents in a pricing experiment")}`;

export default function Page() {
  return (
    <>
      <PageHeader
        title="AI Agents in a Pricing Experiment"
        back={{ href: "/work", label: "Back to Work" }}
        lede="What happens when the participants in an economics experiment are AI agents?"
      >
        <DefinitionList
          items={[
            { label: "Role", value: "Undergraduate research assistant, Smeal College of Business, Penn State" },
            { label: "Timeline", value: "May to Aug 2026" },
            { label: "Tools", value: "Python, AI agents built on large language models" },
            { label: "Scope", value: "Four AI agents, 20+ trials" },
          ]}
        />
      </PageHeader>

      <p className="mt-12 max-w-measure">
        The study isn&apos;t mine to publish, so this page has no results. It covers what I built, how I tested it and what I
        learned.
      </p>

      <ChapterLayout id="ag-setup" title="The setup">
        <Prose>
          <p>
            Economics experiments usually run on people. Over the summer my job was to replicate a published
            experiment on adverse selection, the problem that arises when one side of a trade knows more than the other, with four AI agents as the sellers.
          </p>
          <p>
            Not every participant knows the same things. Economists call that <em>information asymmetry</em>, and
            it&apos;s the condition the agents&apos; decisions are evaluated under.
          </p>
        </Prose>
      </ChapterLayout>

      <ChapterLayout id="ag-method" title="Method">
        <ChapterWide className="mt-0">
          <ol className="flex list-decimal flex-col gap-8 pl-6 marker:text-subtle">
            {METHOD.map((m) => (
              <li key={m.title} className="pl-2">
                <h3 className="type-h4">{m.title}</h3>
                <p className="mt-2 max-w-measure">{m.text}</p>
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
          If you&apos;ve run a similar study, I&apos;d like to compare methods.
        </a>
      </p>

      <CasePager prev={{ href: "/work/sentiment", title: "News Sentiment and the S&P 500" }} />
    </>
  );
}
