import Link from "next/link";

import { HoldoutMiniChart } from "@/components/charts/holdout-mini";
import { Figure } from "@/components/content/figures";
import { FootnoteList } from "@/components/content/footnote-list";
import { FootnoteRef } from "@/components/content/footnote-ref";
import { ExternalLink, TextLink } from "@/components/content/links";
import { MetaLine } from "@/components/content/prose";
import { Section } from "@/components/content/section";
import { CopyEmailButton } from "@/components/site/copy-email";
import { TryToolButton } from "@/components/site/live-window";
import { ToolGlyph } from "@/components/tools/tool-glyph";
import { EMAIL_HREF } from "@/lib/site";
import { toolById, type ToolId } from "@/lib/tools";
import { HOME_CASES, HOME_FIGURES, HOME_QUESTIONS, HOME_TOOLS } from "./content";

/* ------------------------------------------------------------------------------------------------ Selected work */

/**
 * The two case studies as rows on the paper (plan §5): the static real-data holdout chart in columns 1–3 for
 * Reading the News (none for Agents at Market: its chart was illustrative and is cut), the text in columns 5–9,
 * type and dates right-aligned in columns 10–12 (under the title on mobile). Titles are h3 size.
 */
export function SelectedWork() {
  return (
    <Section title="Selected work">
      <ul className="divide-y divide-border border-y border-border">
        {HOME_CASES.map((c) => (
          <li key={c.href} className="grid grid-cols-1 gap-x-6 gap-y-4 py-6 lg:grid-cols-12">
            <div className={c.chart ? "min-w-0 lg:col-span-3 lg:pt-1" : "hidden lg:block lg:col-span-3"}>
              {c.chart && <HoldoutMiniChart className="w-full" height={120} />}
            </div>
            <div className="min-w-0 lg:col-span-5 lg:col-start-5">
              <h3 className="type-h3">
                <Link
                  href={c.href}
                  className="rounded-sm hover:text-primary hover:underline hover:decoration-1 hover:underline-offset-[0.2em]"
                >
                  {c.title}
                </Link>
              </h3>
              <p className="mt-1 type-small text-muted-foreground lg:hidden">{c.end}</p>
              <p className="mt-2 type-lede">{c.question}</p>
              <p className="mt-2">{c.summary}</p>
              <MetaLine items={c.meta} className="mt-3" />
            </div>
            <p className="hidden pt-[0.45em] text-right type-small text-muted-foreground lg:col-span-3 lg:col-start-10 lg:block">
              {c.end}
            </p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* ---------------------------------------------------------------------------------------------------- Tools */

/** Text-button look for "Open site", matching the ghost "Try it here" beside it. */
const actionLink = "inline-flex h-10 items-center px-1 type-small decoration-transparent hover:decoration-current sm:h-8";

/**
 * "Built to find out" (plan §5): the six tools in two columns (one on mobile). Each: the static glyph sketch
 * (48px tall), the name (h4 size), the one sentence, then "Try it here" (live window) and "Open site".
 */
export function BuiltToFindOut() {
  return (
    <Section title="Built to find out" sub="Six tools, each one started as a question I had.">
      <ul className="grid grid-cols-1 gap-x-6 gap-y-12 md:grid-cols-2">
        {HOME_TOOLS.map((t) => {
          const tool = toolById(t.id);
          if (!tool) return null;
          return (
            <li key={t.id} className="min-w-0 max-w-measure">
              <ToolGlyph toolId={t.id as ToolId} className="max-w-full text-foreground" />
              <h3 className="mt-4 type-h4">{tool.name}</h3>
              <p className="mt-1">{t.sentence}</p>
              <div className="mt-2 -ml-1 flex flex-col items-stretch sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
                <TryToolButton toolId={t.id} className="h-10 justify-start sm:h-8" />
                <ExternalLink href={tool.open} className={actionLink}>
                  Open site<span className="sr-only">: {tool.name}</span>
                </ExternalLink>
              </div>
              {t.note && <p className="mt-1 type-caption text-muted-foreground">{t.note}</p>}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/* -------------------------------------------------------------------------------------------- Open questions */

/**
 * "Questions I can’t answer yet": numbered 1–3 (the order is fixed; About refers to them), plain numerals in
 * subtle. Each links to where it came from. Then the ask, with the second copy-email button (plan §8 verdicts).
 */
export function OpenQuestions() {
  return (
    <Section title="Questions I can’t answer yet" id="asking">
      <ol className="flex flex-col gap-6">
        {HOME_QUESTIONS.map((q, i) => (
          <li key={q.href + i} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-2 lg:grid-cols-[1.5rem_minmax(0,66ch)_auto] lg:gap-x-8">
            <span className="text-subtle tabular">{i + 1}</span>
            <p>{q.text}</p>
            <p className="col-start-2 mt-1 lg:col-start-3 lg:mt-0">
              <TextLink href={q.href} className="type-small whitespace-nowrap">
                Where it came from
              </TextLink>
            </p>
          </li>
        ))}
      </ol>
      <div className="mt-8 flex max-w-measure flex-col items-start gap-2">
        <p>
          If you work on any of these, or think I’m asking the wrong question,{" "}
          <a href={EMAIL_HREF} className="link rounded-[2px]">
            tell me
          </a>
          . I’d like to learn from you.
        </p>
        <CopyEmailButton className="-ml-1" />
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------------------------------------- Figures */

/**
 * The six figures as a plain static grid (plan §8 verdict "Tone down"): 3×2 on desktop, 2 columns on mobile, no
 * tiles. Each number's source (the old pull-down "slip") is a footnote: a popover with JS, an anchor without.
 */
export function InFigures() {
  return (
    <Section title="What I’ve worked on, in figures">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-3">
        {HOME_FIGURES.map((f, i) => (
          <Figure
            key={f.label}
            value={
              <>
                {f.value}
                <span className="ml-1 align-top type-body">
                  <FootnoteRef n={i + 1} prefix="figs-" note={<FigureNote f={f} />} />
                </span>
              </>
            }
            label={f.label}
          />
        ))}
      </dl>
      <FootnoteList
        className="mt-12"
        prefix="figs-"
        notes={HOME_FIGURES.map((f) => ({ note: <FigureNote f={f} /> }))}
      />
    </Section>
  );
}

function FigureNote({ f }: { f: (typeof HOME_FIGURES)[number] }) {
  return (
    <>
      {f.source} <TextLink href={f.href}>{f.hrefLabel}</TextLink>
    </>
  );
}

/* ------------------------------------------------------------------------------------------- Off the clock */

/** The off-the-clock line and its link; the flight-path toy is cut (plan §8). */
export function OffTheClock() {
  return (
    <section aria-labelledby="off-title" className="mt-section">
      <h2 id="off-title" className="max-w-measure type-h3">
        Outside of class: aviation, soccer, Chipotle, and The Weeknd on repeat.
      </h2>
      <p className="mt-2">
        <TextLink href="/about#off-the-clock">More about me</TextLink>
      </p>
    </section>
  );
}
