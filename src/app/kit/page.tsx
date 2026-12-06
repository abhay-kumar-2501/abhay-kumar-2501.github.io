import type { Metadata } from "next";
import {
  AppWindow,
  ArrowDown,
  DownloadSimple,
  GithubLogo,
  LinkedinLogo,
} from "@phosphor-icons/react/dist/ssr";

import {
  ChapterLayout,
  ChapterWide,
  DataTable,
  DefinitionList,
  ExternalLink,
  FactRow,
  FigureFrame,
  FootnoteList,
  FootnoteRef,
  InlineFigure,
  MetaLine,
  PageHeader,
  PlotPlaceholder,
  Prose,
  PullLine,
  Row,
  RowList,
  Section,
  TextLink,
} from "@/components/content";
import { CopyEmailButton } from "@/components/site/copy-email";
import { CasePager, NextPage } from "@/components/site/page-end";
import { IllustrativeBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GITHUB_URL, LINKEDIN_URL, RESUME_BUTTON_LABEL, RESUME_LABEL, RESUME_PATH } from "@/lib/site";

import { ControlsDemo, OverlaysDemo, TokenSwatches } from "./kit-demos";

// Temporary reference page for the design system. Delete before launch.
export const metadata: Metadata = {
  title: { absolute: "Kit – Abhay Kumar" },
  robots: { index: false, follow: false },
};

const TOKEN_GROUPS = [
  {
    title: "Surfaces and text",
    tokens: [
      { name: "--background", note: "page ground (bg-background)" },
      { name: "--surface-raised", note: "floating layers, fields (bg-raised)" },
      { name: "--surface-sunken", note: "wells, tracks, table head (bg-sunken)" },
      { name: "--foreground", note: "body and headings (text-foreground)" },
      { name: "--muted-foreground", note: "secondary text (text-muted-foreground)" },
      { name: "--text-subtle", note: "tertiary text (text-subtle)" },
    ],
  },
  {
    title: "Lines and interaction",
    tokens: [
      { name: "--border", note: "decorative rules only (border-border)" },
      { name: "--border-strong", note: "every control outline, axes (border-strong)" },
      { name: "--primary", note: "links, primary button, focus (text-primary)" },
      { name: "--primary-foreground", note: "label on primary" },
      { name: "--accent", note: "hover wash, selected tint (bg-accent)" },
      { name: "--selection", note: "::selection" },
    ],
  },
  {
    title: "Data",
    tokens: [
      { name: "--series-1", note: "benchmark, buy and hold" },
      { name: "--series-2", note: "blue pencil: the model" },
      { name: "--series-3", note: "ochre crayon: your marks" },
      { name: "--series-4", note: "fourth series only" },
      { name: "--data-negative", note: "negative figures (text-data-negative)" },
      { name: "--data-neutral", note: "secondary series, reference" },
      { name: "--grid", note: "gridlines" },
      { name: "--annotation", note: "notes, leaders, holdout split" },
    ],
  },
];

const TYPE_SCALE = [
  { cls: "type-display", note: "80/48px, wdth 72, 600. Home name only.", sample: "Abhay Kumar" },
  { cls: "type-h1", note: "64/40px, wdth 82, 600. Page titles.", sample: "Questions I asked, and what I found." },
  { cls: "type-h2", note: "33/28px, wdth 82, 600. Section titles.", sample: "What the model kept" },
  { cls: "type-h3", note: "26/23px, 600. Chapter subheads, figure titles.", sample: "Growth of $1, validation then holdout" },
  { cls: "type-h4", note: "21/19px, 600. List item titles.", sample: "Senior Student Manager" },
  {
    cls: "type-lede",
    note: "21/19px, 400. Ledes.",
    sample: "Each of these started with something I wanted to know, and ended with a test I could check.",
  },
  {
    cls: "type-body",
    note: "17/16px, 400, 1.6. Body.",
    sample:
      "Markets react to headlines. The question was whether the mood of a day’s news, scored and lagged, says anything about tomorrow’s S&P 500 that the price does not already know.",
  },
  { cls: "type-small", note: "14px, 500. Metadata, labels, buttons, nav.", sample: "Quantitative research, Jan–May 2026" },
  {
    cls: "type-caption",
    note: "14/13px, 400. Captions, footnotes, axis labels.",
    sample: "Fig. 1. The strategy trails from the first month of the holdout.",
  },
  { cls: "type-figure", note: "52/40px, wdth 62, 500, tabular. Fact-row numbers.", sample: "6.5M 522 49.81%" },
];

const SKILLS = [
  { tool: "Python", use: "pandas, scikit-learn, statsmodels", years: "3" },
  { tool: "Excel", use: "Models, pivot tables, Solver", years: "4" },
  { tool: "SQL", use: "Joins, window functions", years: "2" },
];

const NOTES = [
  { note: "Total return with dividends reinvested, 2 Jan 2024 to 9 Jan 2026." },
  { note: "Information coefficient: the rank correlation between the signal and the next day’s return." },
];

function KitBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-12 first:mt-0">
      <h3 className="type-h4">{title}</h3>
      <div className="mt-4">{children}</div>
    </div>
  );
}

export default function KitPage() {
  return (
    <>
      <PageHeader
        title="Design kit"
        lede="Every token, type style and component the site is built from, in both themes. A reference for the port; deleted before launch."
        meta="Ledger palette, Archivo, Phosphor regular"
      />

      <Section title="Colour" sub="Values are read live from the current theme. Switch theme in the header to compare.">
        <TokenSwatches groups={TOKEN_GROUPS} />
      </Section>

      <Section title="Type" sub="One family, Archivo, across its width axis. Use the type-* utilities; never stack two.">
        <ul className="divide-y divide-border border-y border-border">
          {TYPE_SCALE.map((t) => (
            <li key={t.cls} className="grid gap-2 py-6 lg:grid-cols-12 lg:gap-6">
              <div className="lg:col-span-3">
                <p className="type-small">{t.cls}</p>
                <p className="type-caption text-muted-foreground">{t.note}</p>
              </div>
              <p className={`${t.cls} min-w-0 lg:col-span-9 ${t.cls === "type-figure" ? "" : "max-w-measure"}`}>
                {t.sample}
              </p>
            </li>
          ))}
        </ul>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <p>
            Inline figures: lost to buy-and-hold by <InlineFigure value="-12.95%" /> against{" "}
            <InlineFigure value="+47.09%" />. Tabular: <span className="tabular">1,234.50 / 98.10</span>.
          </p>
          <p>
            Prose link: <TextLink href="/record">the Record</TextLink>. External:{" "}
            <ExternalLink href={LINKEDIN_URL}>LinkedIn</ExternalLink>. Quiet:{" "}
            <TextLink href="/about" tone="quiet">
              About
            </TextLink>
            .
          </p>
        </div>
      </Section>

      <Section title="Buttons" sub="Three variants. Labels verb first, sentence case, no arrows.">
        <KitBlock title="Primary, outline, ghost">
          <div className="flex flex-wrap items-center gap-4">
            <Button>Check my line</Button>
            <Button asChild>
              <a href={RESUME_PATH}>
                <DownloadSimple aria-hidden />
                {RESUME_BUTTON_LABEL}
              </a>
            </Button>
            <Button variant="outline">Skip to the answers</Button>
            <Button variant="ghost">
              <AppWindow aria-hidden />
              Try it here
            </Button>
            <Button variant="ghost">
              <ArrowDown aria-hidden />
              Open the explorer
            </Button>
            <CopyEmailButton />
          </div>
        </KitBlock>
        <KitBlock title="Disabled">
          <div className="flex flex-wrap items-center gap-4">
            <Button disabled>Check my line</Button>
            <Button variant="outline" disabled>
              Flip 10
            </Button>
            <Button variant="ghost" disabled>
              Request by email
            </Button>
          </div>
        </KitBlock>
        <KitBlock title="Links with marks">
          <div className="flex flex-wrap items-center gap-6 type-small">
            <ExternalLink href={LINKEDIN_URL} icon={<LinkedinLogo aria-hidden className="size-4" />}>
              LinkedIn
            </ExternalLink>
            <ExternalLink href={GITHUB_URL} icon={<GithubLogo aria-hidden className="size-4" />}>
              GitHub
            </ExternalLink>
            <a href={RESUME_PATH} className="link rounded-[2px]">
              {RESUME_LABEL}
            </a>
          </div>
        </KitBlock>
      </Section>

      <Section title="Controls">
        <ControlsDemo />
      </Section>

      <Section title="Floating layers" sub="Tooltip (hover or focus the icon), dialog, sheet and toast.">
        <OverlaysDemo />
      </Section>

      <Section title="Figure frame" sub="Title, badge, legend, plot, caption with figure number and source.">
        <FigureFrame
          number={1}
          title="Growth of $1, validation then holdout"
          legend={[
            { label: "Buy and hold", color: "var(--series-1)" },
            { label: "Strategy", color: "var(--series-2)" },
            { label: "Holdout split", color: "var(--annotation)", kind: "dashed" },
          ]}
          caption="The strategy keeps pace while it is judged, then trails from the first month of the holdout."
          source="Source: placeholder data for the kit."
        >
          <PlotPlaceholder />
        </FigureFrame>
        <FigureFrame
          title="A market with one informed agent"
          illustrative
          legend={[
            { label: "Informed", color: "var(--series-2)", kind: "square" },
            { label: "Uninformed", color: "var(--series-3)", kind: "square" },
          ]}
          caption="Illustrative: shows the idea of information asymmetry, not the experiment’s data."
        >
          <PlotPlaceholder height={200} />
        </FigureFrame>
        <p className="type-small text-muted-foreground">
          Standalone badge: <IllustrativeBadge className="ml-2 align-middle" />
        </p>
      </Section>

      <Section title="Facts and definitions">
        <FactRow
          items={[
            { value: "6.5M", label: "News stories, 2000–2023" },
            { value: "522", label: "Unseen days in the holdout" },
            { value: "-12.95%", label: "Strategy, vs +47.09% buy and hold" },
            { value: "49.81%", label: "Days it called the direction right" },
          ]}
        />
        <div className="mt-12">
          <DefinitionList
            columns={2}
            items={[
              { label: "Role", value: "Co-author, group of two" },
              { label: "Timeline", value: "Jan–May 2026" },
              { label: "Team", value: "With a classmate" },
              { label: "Tools", value: "Python, pandas, scikit-learn" },
              { label: "Course", value: "Data Science for Finance" },
            ]}
          />
        </div>
        <PullLine className="mt-12">
          What I took from it: the result I most want to be true is the one to check hardest.
        </PullLine>
      </Section>

      <ChapterLayout title="The question" sub="Chapter layout: rail, holdout line, body.">
        <Prose>
          <p>
            The body sits in columns 5 to 11 with the 1px holdout line in the gap before it. Markers open a
            popover and still work as plain links without script
            <FootnoteRef n={1} note={NOTES[0].note} />. Links in prose look{" "}
            <a href="#kit-notes">like this</a>, and <em>emphasis</em> is the only italic.
          </p>
          <p>
            A second note on the measure used
            <FootnoteRef n={2} note={NOTES[1].note} />.
          </p>
          <ol>
            <li>News in: 6.5M stories, deduplicated.</li>
            <li>Score and time: one sentiment score per story, lagged a day.</li>
            <li>Features: daily averages and their changes.</li>
          </ol>
        </Prose>
        <ChapterWide>
          <FigureFrame title="A figure that runs to column 12" className="my-0">
            <PlotPlaceholder height={180} />
          </FigureFrame>
        </ChapterWide>
      </ChapterLayout>

      <Section title="Rows" sub="Bordered rows, no boxes. Title at h4 size.">
        <RowList>
          <Row
            title="Reading the News"
            href="/work/sentiment"
            end="Quantitative research, 2026"
            aside={<PlotPlaceholder height={96} />}
            meta={<MetaLine as="span" items={["Python", "Elastic Net", "holdout test"]} />}
          >
            <p className="type-lede">Does news sentiment predict the S&amp;P 500?</p>
            <p>6.5M stories, one Elastic Net, and 522 days it had never seen.</p>
          </Row>
          <Row
            title="Senior Student Manager"
            line
            aside={
              <>
                <p className="type-small">Oct 2024 – present</p>
                <p className="type-small text-muted-foreground">Work, leadership</p>
              </>
            }
          >
            <p>Penn State Auxiliary &amp; Business Services</p>
          </Row>
        </RowList>
      </Section>

      <Section title="Table">
        <DataTable
          caption="Skills, as listed on the résumé (sample rows)."
          rowKey={(r) => r.tool}
          rows={SKILLS}
          columns={[
            { key: "tool", header: "Tool", cell: (r) => r.tool },
            { key: "use", header: "Used for", cell: (r) => r.use },
            { key: "years", header: "Years", numeric: true, cell: (r) => r.years },
          ]}
        />
      </Section>

      <Section title="Notes" id="kit-notes">
        <FootnoteList notes={NOTES} />
      </Section>

      <Section title="Page ends" sub="Case pager on case studies; one “Next” row everywhere else.">
        <CasePager
          className="mt-0"
          prev={{ href: "/work/sentiment", title: "Reading the News" }}
          next={{ href: "/work/agents", title: "Agents at Market" }}
        />
      </Section>
      <NextPage href="/work" title="Work" />
    </>
  );
}
