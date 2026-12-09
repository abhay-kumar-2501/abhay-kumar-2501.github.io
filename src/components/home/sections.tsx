import { ExternalLink, TextLink } from "@/components/content/links";
import { RowList } from "@/components/content/rows";
import { Section } from "@/components/content/section";
import { CopyEmailButton } from "@/components/site/copy-email";
import { CaseList } from "@/components/work/case-list";
import { EMAIL_HREF } from "@/lib/site";
import { toolById } from "@/lib/tools";
import { HOME_QUESTIONS, HOME_TOOLS } from "./content";

/** The two case studies, the same list as on Work. */
export function CaseStudies() {
  return (
    <Section title="Case studies">
      <CaseList />
    </Section>
  );
}

/**
 * The six tools as a two-column text list from 768px: name, the one sentence, "Open site". The live window
 * ("Try it here") and the load notes stay on Work.
 */
export function Tools() {
  return (
    <Section title="Tools I built">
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
              </p>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/**
 * "Questions I can't answer yet": plain rows, no numerals (they are not a sequence). The text sits at the measure
 * in columns 1 to 8; from 1024px "Where it came from" is right-aligned in columns 9 to 12, the same column and
 * right edge as the case rows' role and dates (Row `end`), under the text below that. Then the ask; from 1024px its
 * copy-email button ends on that same right edge (`-mr-1` takes back the ghost button's padding).
 */
export function OpenQuestions() {
  return (
    <Section title="Questions I can't answer yet" id="asking" className="scroll-mt-6">
      <RowList>
        {HOME_QUESTIONS.map((q) => (
          <li key={q.text} className="grid rule-b grid-cols-1 gap-x-6 gap-y-2 py-6 lg:grid-cols-12">
            <p className="max-w-measure lg:col-span-8">{q.text}</p>
            <p className="type-small lg:col-span-4 lg:col-start-9 lg:pt-[0.2em] lg:text-right">
              <TextLink href={q.href}>Where it came from</TextLink>
            </p>
          </li>
        ))}
      </RowList>
      <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 lg:grid lg:grid-cols-12 lg:gap-x-6">
        <p className="max-w-measure lg:col-span-8">
          If you work on any of these, or think I&apos;m asking the wrong question,{" "}
          <a href={EMAIL_HREF} className="link rounded-[2px]">
            email me
          </a>
          .
        </p>
        <CopyEmailButton className="lg:col-span-4 lg:col-start-9 lg:-mr-1 lg:justify-self-end" />
      </div>
    </Section>
  );
}
