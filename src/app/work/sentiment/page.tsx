import type { ReactNode } from "react";
import { EnvelopeSimple } from "@phosphor-icons/react/dist/ssr";

import { ChapterLayout, ChapterWide } from "@/components/content/chapter";
import { DefinitionList } from "@/components/content/definition-list";
import { FootnoteRef } from "@/components/content/footnote-ref";
import { TextLink } from "@/components/content/links";
import { PageHeader } from "@/components/content/page-header";
import { Prose, MutedParagraph } from "@/components/content/prose";
import { Row, RowList } from "@/components/content/rows";
import { Section } from "@/components/content/section";
import { Coefficients } from "@/components/sentiment/coefficients";
import { CoinTest } from "@/components/sentiment/coin-test";
import { Explorer } from "@/components/sentiment/explorer";
import { GrowthFigure } from "@/components/sentiment/growth-figure";
import { FigureOrder, SentimentNoteList, SentimentNoteRef } from "@/components/sentiment/figure-order";
import { note } from "@/components/sentiment/notes";
import { CasePager } from "@/components/site/page-end";
import { Button } from "@/components/ui/button";
import { OG_SENTIMENT, pageMetadata, pageTitle } from "@/lib/metadata";
import { EMAIL_HREF } from "@/lib/site";

export const metadata = pageMetadata({
  title: pageTitle("News Sentiment and the S&P 500"),
  description:
    "Abhay Kumar and Mohammed Almasbah tested whether daily news sentiment predicts the S&P 500, then checked the strategy against buy and hold on 522 trading days the model had never seen.",
  path: "/work/sentiment",
  type: "article",
  image: OG_SENTIMENT,
});

const mail = (subject: string) => `${EMAIL_HREF}?subject=${encodeURIComponent(subject)}`;

/** The method, in order: a plain ordered list, each step titled. `note` is the note marker after the text. */
const METHOD: readonly { title: string; text: string; note?: number }[] = [
  {
    title: "About 6.5M stories, and one return a day",
    text: `U.S.-economy news from Alexandria Technology's AE@USA feed, 2000 to 2023, lined up against daily S&P 500 close-to-close returns. Most of the work here was making the news dates and the trading dates line up.`,
    note: 1,
  },
  {
    title: "Each story gets a sentiment score and a trading day",
    text: "Each story carries a sentiment score from the feed; the features in the next step also use its positive and negative probabilities. The harder part is timing: a story counts toward a day only if it landed before the 4 PM Eastern close. Stories after the close move to the next day; any that would land on a weekend or holiday (502,298 of them) move to the next trading day.",
    note: 2,
  },
  {
    title: "15 features for each news day",
    text: "The 15 measurements, or features, fall into six families: sentiment level, dispersion (how much stories disagree), volume and attention, probability and confidence, topic tone for the Fed and markets, and momentum (the recent trend). Rolling features, the ones that look back over several days, are shifted by a day, so no row uses data from after its own date.",
  },
  {
    title: "An Elastic Net, tuned without shuffling",
    text: "We used an Elastic Net, a kind of linear regression that penalizes a model for leaning on too many inputs. It combines two penalties: LASSO, which sets weak inputs to zero, and Ridge, which keeps the weights stable when inputs move together, as many of our 15 measures do. A grid search over five time-ordered folds (GridSearchCV with TimeSeriesSplit) picked alpha = 0.00006 and l1_ratio = 0.95; the scaler was fit on training data only. It kept six of the 15 features (see What the model kept).",
  },
  {
    title: "Train, validate, then stop changing the model",
    text: "Trained on January 2000 to March 2019, validated on March 2019 to December 2023, then left unchanged. We never shuffled the data. The holdout, 522 trading days from January 2024, was scored once, with no refitting. This is a single split. We didn't re-train the model as new data came in, which would be a rolling walk-forward test.",
    note: 3,
  },
  {
    title: "Buy if it expects a rise, short if it expects a fall",
    text: "Each day the strategy bets with the model's forecast for tomorrow: long (owning the index) or short (betting against it). We compare that with simply holding the index. Results are before trading costs. On the holdout: −12.95% against +47.09%.",
  },
];

/** Follow-up tests the study points to (future work, not results). */
const FOLLOW_UPS: readonly { title: string; text: string; link?: ReactNode; note?: ReactNode }[] = [
  {
    title: "Intraday timing",
    text: "A daily close-to-close return blurs when news actually lands. Matching stories to intraday prices would test whether the news predicts returns in the first minutes, before prices adjust to it.",
  },
  {
    title: "Calm markets versus stressed ones",
    text: "Sentiment may matter only in some kinds of market, calm or stressed. Letting each feature have a different effect in calm and stressed markets would show this, instead of averaging the two together.",
    link: <TextLink href="#scene">See the two stress periods in Fig.&nbsp;1</TextLink>,
  },
  {
    title: "Transaction costs",
    text: "Switching sides every day costs money. Adding trading costs would lower the strategy's return further, and it already lost to buy and hold before costs.",
    // The explorer's what-if note, so it has a marker on the page while the explorer is closed.
    note: <SentimentNoteRef n={8} closedOnly />,
    link: <TextLink href="#explore">Try a cost in the explorer</TextLink>,
  },
  {
    title: "Sentiment plus price context",
    text: "Pairing the news with price-based context (realized volatility, the yield curve) would judge the news tone against current market conditions, not on its own.",
  },
];

const DELIVERABLES = [
  {
    title: "Final report",
    text: "Our group report (with Mohammed Almasbah): data and the 4 PM cutoff, the model, validation and holdout results, and the limits.",
    subject: "Request: final report, news sentiment and S&P 500 study",
  },
  {
    title: "Presentation",
    text: "A shorter version of the report: the question, the data steps, what the model kept and the holdout results.",
    subject: "Request: presentation, news sentiment and S&P 500 study",
  },
];

export default function Page() {
  return (
    <FigureOrder>
      <PageHeader
        title={"News Sentiment and the S&P\u00a0500"}
        back={{ href: "/work", label: "Back to Work" }}
        lede={"Can the tone of daily news predict the next day's S&P\u00a0500 return?"}
      >
        <MutedParagraph>
          The model looked skilled in the 2019 to 2023 validation period, then lost to the index on days it had never seen. The main thing I
          learned is to trust the holdout over the validation run.
        </MutedParagraph>
        <DefinitionList
          className="mt-8"
          items={[
            {
              label: "Outcome",
              value: (
                <>
                  On unseen data, our strategy lost to buy and hold by about 60 percentage points (see{" "}
                  <TextLink href="#scene">Fig.&nbsp;1</TextLink>). The rest of this page explains why.
                </>
              ),
            },
            { label: "Role", value: "Co-author, with Mohammed Almasbah" },
            { label: "Course", value: "Class project, Data Science for Finance, Penn State" },
            { label: "Timeline", value: "Jan to May 2026" },
            { label: "Tools", value: "Python, pandas, scikit-learn" },
          ]}
        />
      </PageHeader>

      <p className="mt-12 max-w-measure">
        We scored about 6.5M news stories from 2000 to 2023, then tested the model on 522 holdout days it had
        never seen. The strategy finished at <span className="font-semibold text-data-negative tabular">−12.95%</span>{" "}
        while buy and hold made <span className="font-semibold tabular">+47.09%</span>, and it predicted the
        market&apos;s direction correctly on <span className="font-semibold tabular">49.81%</span> of days, about as often as
        a coin flip.
      </p>

      <ChapterLayout id="ch1" title="What we tested">
        <Prose>
          <p>
            Markets react to headlines. The question we wanted answered is narrower:{" "}
            <strong>
              if you score the tone of the news each day, can you trade on it the next day and beat simply holding
              the index?
            </strong>
          </p>
          <p>
            Mohammed Almasbah and I tested it for our Data Science for Finance class project. The steps below are the
            method in order. Timing is the easiest place for a study like this to go wrong, so step 2 matters most: a story only
            counts toward a return if a trader could have read it before the close.
          </p>
        </Prose>

        <ChapterWide className="mt-12" >
          <h3 id="method" className="type-h3">
            Method
          </h3>
          <ol className="mt-6 flex list-decimal flex-col gap-8 pl-6 marker:text-subtle">
            {METHOD.map((m) => (
              <li key={m.title} className="pl-2">
                <h4 className="type-h4">{m.title}</h4>
                <p className="mt-2 max-w-measure">
                  {m.text}
                  {m.note && <FootnoteRef n={m.note} note={note(m.note)} />}
                </p>
              </li>
            ))}
          </ol>
        </ChapterWide>
      </ChapterLayout>

      <ChapterLayout id="scene" title="The test, step by step">
        <span id="ch2" />
        <ChapterWide className="mt-0">
          <GrowthFigure />
        </ChapterWide>
      </ChapterLayout>

      <ChapterLayout id="explore" title="Check it yourself">
        <Prose>
          <p>
            Fig.&nbsp;1 walks through the result in order. This version lets you read the value on any date and move the
            line that splits the period we judged the model on from the period after it. The stored data covers the
            validation and holdout windows only; the 2000 to 2019 training years aren&apos;t in it, so they aren&apos;t
            drawn.
            <FootnoteRef n={4} note={note(4)} />
          </p>
        </Prose>
        <ChapterWide className="my-0">
          <Explorer />
        </ChapterWide>
      </ChapterLayout>

      <ChapterLayout id="ch3" title="What the model kept">
        <Prose>
          <p>
            Tuning chose <strong>alpha = 0.00006</strong> and an <strong>l1_ratio of 0.95</strong>: an Elastic Net
            that is almost pure LASSO, the penalty that drops weak inputs altogether. It kept six of the 15
            features and set the other nine to exactly zero.
          </p>
          <p>
            The signs on the six point the same way: they suggest good news about the market is already reflected in the price. Pick a feature to
            see what its sign says.
            <SentimentNoteRef n={5} />
          </p>
        </Prose>
        <ChapterWide>
          <Coefficients />
        </ChapterWide>
        <Prose>
          <p>
            The penalty kept the model small on the training data. It couldn&apos;t make the inputs predictive. On the holdout the results fit the efficient-markets view: by the time a
            story is published, its sentiment seems to be already reflected in the price.
            <SentimentNoteRef n={6} /> <strong>In our test, daily news sentiment alone was not a basis for trading.</strong>
          </p>
        </Prose>
        <ChapterWide>
          <CoinTest />
        </ChapterWide>
      </ChapterLayout>

      {/* In the chapter body's column, but past the end of the chapter rule: a plain muted paragraph. */}
      <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 lg:gap-x-6">
        <MutedParagraph className="lg:col-span-8 lg:col-start-5">
          The model&apos;s run of correct predictions in mid-2024 looked like skill, but it didn&apos;t last through the rest of
          the holdout.
        </MutedParagraph>
      </div>

      <Section title="Follow-up tests" id="ch4">
        <RowList>
          {FOLLOW_UPS.map((q) => (
            <Row key={q.title} title={q.title}>
              <p className="max-w-measure">
                {q.text}
                {q.note}
              </p>
              {q.link && <p className="mt-2">{q.link}</p>}
            </Row>
          ))}
        </RowList>
      </Section>

      <Section title="Deliverables" id="deliverables">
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
        <p className="mt-6 max-w-measure">
          The group report and the presentation aren&apos;t posted publicly, but I can send either. If you see a flaw in the method,{" "}
          <a className="link rounded-[2px]" href={mail("A flaw in the news sentiment study")}>
            tell me
          </a>
          .
        </p>
      </Section>

      <section aria-labelledby="notes-h" className="mt-section">
        <h2 id="notes-h" className="type-h3">
          Notes
        </h2>
        <SentimentNoteList className="mt-6" />
      </section>

      <CasePager next={{ href: "/work/agents", title: "AI Agents in a Pricing Experiment" }} />
    </FigureOrder>
  );
}
