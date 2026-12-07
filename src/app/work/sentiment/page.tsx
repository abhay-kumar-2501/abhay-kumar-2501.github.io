import { EnvelopeSimple } from "@phosphor-icons/react/dist/ssr";

import {
  ChapterLayout,
  ChapterWide,
  DefinitionList,
  FactRow,
  FootnoteList,
  FootnoteRef,
  PageHeader,
  Prose,
  PullLine,
  Row,
  RowList,
  Section,
  TextLink,
} from "@/components/content";
import { Coefficients } from "@/components/sentiment/coefficients";
import { CoinTest } from "@/components/sentiment/coin-test";
import { Explorer } from "@/components/sentiment/explorer";
import { GrowthFigure } from "@/components/sentiment/growth-figure";
import { note, SENTIMENT_NOTES } from "@/components/sentiment/notes";
import { CopyEmailButton } from "@/components/site/copy-email";
import { CasePager } from "@/components/site/page-end";
import { Button } from "@/components/ui/button";
import { pageMetadata } from "@/lib/metadata";
import { EMAIL_HREF } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Reading the News — Abhay Kumar",
  description:
    "Case 02.1: a Data Science for Finance class project on whether daily news sentiment predicts the S&P 500. 6.5M stories, one Elastic Net, 522 unseen trading days: the strategy lost 12.95% while buy-and-hold gained 47.09%. IC −0.02.",
  path: "/work/sentiment",
});

const mail = (subject: string) => `${EMAIL_HREF}?subject=${encodeURIComponent(subject)}`;

/** The method, one step at a time: the old six-step stepper, read as a list (plan: no set pieces). */
const METHOD = [
  {
    title: "Roughly 6.5 million stories, and one return a day",
    tag: "Data",
    text: "US-economy news from Alexandria Technology’s AE@USA feed, 2000–2023, lined up against daily S&P 500 close-to-close returns. Nothing clever yet — just two tables that have to agree on what “a day” means.",
  },
  {
    title: "Every story gets a tone, and a trading day",
    tag: "Sentiment scoring and timing",
    text: "Each story carries a sentiment score from the feed; the features in step 3 also use its positive and negative probabilities. The harder part is the clock: a story counts toward a day only if it landed before the 4 PM Eastern close. Stories after the close move to the next day; any that would land on a weekend or holiday — 502,298 of them — roll on to the next real trading day.",
  },
  {
    title: "Fifteen ways to describe a news day",
    tag: "Features",
    text: "Six families: sentiment level, dispersion (how much stories disagree), volume and attention, probability and confidence, topic tone for the Fed and markets, and momentum (the recent trend). Rolling features, the ones that look back over several days, are shifted by a day, so no row can peek at its own future.",
  },
  {
    title: "An Elastic Net, tuned without shuffling",
    tag: "The model",
    text: "We used an Elastic Net, a kind of linear regression that penalizes a model for leaning on too many inputs. It blends LASSO’s habit of zeroing out weak inputs with Ridge’s steadiness when inputs move together, and fifteen sentiment measures are mostly cousins of each other. A grid search over five time-ordered folds (GridSearchCV with TimeSeriesSplit) picked alpha = 6×10⁻⁵ and l1_ratio = 0.95; the scaler was fit on training data only. It kept six of fifteen features (see What the model kept).",
  },
  {
    title: "Train, validate, then stop touching it",
    tag: "Validation, then the holdout",
    text: "Trained on January 2000 to March 2019, validated on March 2019 to December 2023, then locked. We never shuffled the data. The holdout — 522 trading days from January 2024 — was scored once, with no refitting. This is a single split. We didn’t re-train the model as new data came in, which would be a rolling walk-forward test.",
  },
  {
    title: "Long if it expects up, short if it expects down",
    tag: "Strategy",
    text: "Each day the strategy bets with the model’s forecast for tomorrow: long (owning the index) or short (betting against it). We compare that with simply holding the index. Results are before trading costs. On the holdout: −12.95% against +47.09%.",
  },
];

const QUESTIONS = [
  {
    title: "Intraday timing",
    text: "A daily close-to-close return blurs when news actually lands. Matching stories to intraday prices would test whether any edge lives in the first minutes — before the story is priced.",
    link: <TextLink href="/#asking">It’s still on my list of open questions</TextLink>,
  },
  {
    title: "Calm markets versus stressed ones",
    text: "Sentiment may matter only in some kinds of market, calm or stressed. Letting each feature act differently by market regime would let the model say so, instead of averaging it away.",
    link: <TextLink href="#scene">See the two stress periods in Fig. 1</TextLink>,
  },
  {
    title: "Transaction costs",
    text: "Switching sides every day isn’t free. Adding costs would raise the bar a signal has to clear, and this one didn’t clear it even before costs.",
    link: <TextLink href="#explore">Try a cost in the explorer</TextLink>,
  },
  {
    title: "Sentiment plus price context",
    text: "Pair the news with price-based context — realized volatility, the yield curve — so tone is read against the market it lands in, not on its own.",
    link: (
      <a className="link rounded-[2px]" href={mail("Sentiment plus price context")}>
        Tried this? Tell me how
      </a>
    ),
  },
];

const DELIVERABLES = [
  {
    title: "Final report",
    text: "Our group report (with Mohammed Almasbah): data and the 4 PM cutoff, the model, validation and holdout results, and the limits.",
    subject: "Request: final report — news sentiment & S&P 500 study",
  },
  {
    title: "Presentation",
    text: "The same story, shorter: the question, the pipeline, what the model kept and why the holdout is the result.",
    subject: "Request: presentation — news sentiment & S&P 500 study",
  },
];

export default function Page() {
  return (
    <>
      <PageHeader
        title="Reading the News"
        back={{ href: "/work", label: "Work" }}
        lede="Does the news move the market, predictably?"
        meta="Quantitative research, class project for Data Science for Finance, Jan–May 2026"
      >
        <PullLine>
          <span className="font-semibold">What I took from it: </span>
          The result I most want to be true is the one to check hardest.
        </PullLine>
        <DefinitionList
          className="mt-8"
          items={[
            { label: "Role", value: "Co-author, group of two" },
            { label: "Team", value: "With Mohammed Almasbah" },
            { label: "Course", value: "Class project, Data Science for Finance, Penn State" },
            { label: "Timeline", value: "Jan–May 2026" },
            { label: "Tools", value: "Python, pandas, scikit-learn" },
            {
              label: "Outcome",
              value: (
                <>
                  On unseen data, our strategy lost to buy-and-hold by about 60 percentage points.{" "}
                  <TextLink href="#scene">See it happen</TextLink>. The rest of this page is what we learned.
                </>
              ),
            },
          ]}
        />
      </PageHeader>

      <FactRow
        className="mt-16"
        items={[
          { value: "6.5M", label: "News stories, 2000–2023" },
          { value: "522", label: "Unseen holdout days" },
          { value: "-12.95%", label: "Strategy, vs +47.09% buy-and-hold" },
          { value: "49.81%", label: "Days it called the direction right (a coin flip)" },
        ]}
      />

      <ChapterLayout id="ch1" title="The question" sub="What we built, and the rules we held it to.">
        <Prose>
          <p>
            Markets react to headlines. Nobody argues with that. The question we wanted answered is narrower:{" "}
            <strong>
              if you score the tone of the news each day, can you trade on it the next — and beat simply holding the
              index?
            </strong>
          </p>
          <p>
            Mohammed Almasbah and I tested it for our Data Science for Finance class project. We scored roughly{" "}
            <strong>6.5 million US-economy news stories</strong> (Alexandria Technology’s AE@USA feed, 2000–2023) and
            lined them up against daily S&amp;P 500 close-to-close returns.
            <FootnoteRef n={1} note={note(1)} />
          </p>
          <p>
            Timing is where a study like this can fool itself, so we drew a hard line at <strong>4 PM Eastern</strong>,
            the market close, adjusted for time zones and daylight saving. A story only counts toward a return if a
            trader could have read it in time to act. Stories after the close move to the next day, and any that would
            land on a weekend or holiday (502,298 of them) roll on to the next real trading day.
            <FootnoteRef n={2} note={note(2)} />
          </p>
          <p>
            We described each day with 15 measurements (features, in the jargon) from six families: how positive the
            news was, how much stories disagreed, how many there were, how confident the scores were, the tone of Fed
            and market coverage, and which way tone was trending. Any feature that looks back over several days was
            shifted by a day, so no day could see its own future.
          </p>
          <p>We used one standard model, an Elastic Net, tuned without ever letting it see the future. The steps below have the details.</p>
          <p>
            Then we locked it and pointed it at two years it had never seen. Those two years are the holdout.
            <FootnoteRef n={3} note={note(3)} />
          </p>
        </Prose>

        <ChapterWide className="mt-12" >
          <h3 id="method" className="type-h3">
            The method, one step at a time
          </h3>
          <ol className="mt-6 divide-y divide-border border-y border-border">
            {METHOD.map((m, i) => (
              <li key={m.title} className="grid gap-x-6 gap-y-2 py-6 md:grid-cols-[10rem_minmax(0,1fr)]">
                <p className="type-small text-muted-foreground">
                  Step {i + 1}, {m.tag}
                </p>
                <div>
                  <h4 className="type-h4">{m.title}</h4>
                  <p className="mt-2 max-w-measure">{m.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </ChapterWide>
      </ChapterLayout>

      <ChapterLayout id="scene" title="The test, step by step" sub="The chart replays the result in four steps.">
        <span id="ch2" />
        <ChapterWide className="mt-0">
          <GrowthFigure />
        </ChapterWide>
      </ChapterLayout>

      <ChapterLayout id="explore" title="Check it yourself" sub="The same curves, on one timeline, for reading closely.">
        <Prose>
          <p>
            Fig. 1 tells the result in order. This version lets you read any point, zoom into a stretch, and move the
            line between “what we judged the model on” and “what came next.” The stored data covers the validation and
            holdout windows only; the 2000–2019 training years aren’t in it, so they aren’t drawn.
            <FootnoteRef n={4} note={note(4)} />
          </p>
        </Prose>
        <ChapterWide className="my-0">
          <Explorer />
        </ChapterWide>
      </ChapterLayout>

      <ChapterLayout id="ch3" title="What the model kept" sub="Fifteen features in. Six survived the penalty.">
        <Prose>
          <p>
            Tuning landed on <strong>alpha = 6×10⁻⁵</strong> and an <strong>l1_ratio of 0.95</strong> — an Elastic Net
            that is almost pure LASSO, the penalty that drops weak inputs altogether. It kept six of the fifteen
            features and set the other nine to exactly zero.
          </p>
          <p>
            The signs on the six tell one story: good news about the market is already in the price. Pick a feature to
            see what its sign says.
            <FootnoteRef n={6} note={note(6)} />
          </p>
        </Prose>
        <ChapterWide>
          <Coefficients />
        </ChapterWide>
        <Prose>
          <p>
            The penalty did its job: it kept the model small and honest inside the sample. It couldn’t make the inputs
            predictive. On the holdout the results are what the efficient-markets view would predict: by the time a
            story is published, its sentiment is in the price.
            <FootnoteRef n={7} note={note(7)} /> <strong>Daily news sentiment alone is not a basis for trading.</strong>
          </p>
          <p>
            What I took from it is the line at the top of this page. The validation run looked like skill. The holdout
            said otherwise, and the holdout is the result. The study also left me with questions it couldn’t answer —
            they’re listed below. If you’ve worked on any of them, I’d like to hear how you approached it.
          </p>
        </Prose>
        <ChapterWide>
          <CoinTest />
        </ChapterWide>
      </ChapterLayout>

      <blockquote className="mt-section">
        <p className="max-w-[30ch] type-h2 text-balance">
          A hot streak in mid-2024 looked like a signal. The rest of the holdout called it noise.
        </p>
        <footer className="mt-3 type-small text-muted-foreground">The finding, in one line</footer>
      </blockquote>

      <Section title="What we still want to know" sub="From the report’s limitations." id="ch4">
        <RowList>
          {QUESTIONS.map((q) => (
            <Row key={q.title} title={q.title}>
              <p className="max-w-measure">{q.text}</p>
              <p className="mt-2">{q.link}</p>
            </Row>
          ))}
        </RowList>
      </Section>

      <Section title="Deliverables" sub="The group report and the deck. Available on request." id="deliverables">
        <RowList>
          {DELIVERABLES.map((d) => (
            <Row
              key={d.title}
              title={d.title}
              end={
                <Button asChild variant="outline">
                  <a href={mail(d.subject)}>
                    <EnvelopeSimple aria-hidden />
                    Request by email
                  </a>
                </Button>
              }
            >
              <p className="max-w-measure">{d.text}</p>
            </Row>
          ))}
        </RowList>
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3">
          <p className="max-w-measure">
            Not posted publicly. I’m happy to send either and walk through it. If you see a flaw in the method,{" "}
            <a className="link rounded-[2px]" href={mail("A flaw in the news sentiment study")}>
              tell me
            </a>
            .
          </p>
          <CopyEmailButton />
        </div>
      </Section>

      <section aria-labelledby="notes-h" className="mt-section">
        <h2 id="notes-h" className="type-h3">
          Notes
        </h2>
        <FootnoteList className="mt-6" notes={SENTIMENT_NOTES.map((n) => ({ note: n }))} />
      </section>

      <CasePager next={{ href: "/work/agents", title: "Agents at Market" }} />
    </>
  );
}
