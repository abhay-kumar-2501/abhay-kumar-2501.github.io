import { ExternalLink, TextLink } from "@/components/content/links";
import { Section } from "@/components/content/section";
import { CopyEmailButton } from "@/components/site/copy-email";
import { CaseList } from "@/components/work/case-list";
import { EMAIL_HREF } from "@/lib/site";
import { toolById } from "@/lib/tools";
import { HOME_QUESTIONS, HOME_TOOLS } from "./content";

/** The two case studies, the same list as on Work. */
export function SelectedWork() {
  return (
    <Section title="Selected work">
      <CaseList />
    </Section>
  );
}

/**
 * The six tools as a two-column text list (design audit P1-7): name, the one sentence, "Open site". The live
 * window ("Try it here") stays on Work.
 */
export function Tools() {
  return (
    <Section title="Tools">
      <ul className="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2">
        {HOME_TOOLS.map((t) => {
          const tool = toolById(t.id);
          if (!tool) return null;
          return (
            <li key={t.id} className="min-w-0 max-w-measure">
              <h3>{tool.name}</h3>
              <p className="mt-1">{t.sentence}</p>
              <p className="mt-2 type-small">
                <ExternalLink href={tool.open}>
                  Open site<span className="sr-only">: {tool.name}</span>
                </ExternalLink>
                {t.note && <span className="ml-3 text-muted-foreground">{t.note}</span>}
              </p>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/**
 * "Questions I can’t answer yet": numbered 1–3 (the order is fixed; About refers to them), plain numerals in
 * subtle. Each links to where it came from. Then the ask, with the copy-email button.
 */
export function OpenQuestions() {
  return (
    <Section title="Questions I can’t answer yet" id="asking" className="scroll-mt-6">
      <ol className="flex flex-col gap-6">
        {HOME_QUESTIONS.map((q, i) => (
          <li
            key={q.href + i}
            className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-2 lg:grid-cols-[1.5rem_minmax(0,66ch)_auto] lg:gap-x-8"
          >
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
          .
        </p>
        <CopyEmailButton className="-ml-1" />
      </div>
    </Section>
  );
}
