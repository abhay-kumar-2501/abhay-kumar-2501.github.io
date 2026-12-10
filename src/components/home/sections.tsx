import { ExternalLink, TextLink } from "@/components/content/links";
import { ContactLinks } from "@/components/site/contact";
import { TitleWithYear } from "@/components/content/rows";
import { Section } from "@/components/content/section";
import { CaseList } from "@/components/work/case-list";
import { TOOLS } from "@/lib/tools";
import { CASE_SUMMARY_BEFORE_ANSWER, GUESS } from "./guess-content";
import { AnswerGate } from "./answer-gate";

/**
 * The research (the two case studies), the same citation-style list as on Work. The sentiment row sits just under the strategy guess, so on Home its
 * summary leaves out the holdout figures until the visitor has made or skipped the call (AnswerGate).
 */
export function CaseStudies() {
  return (
    <Section title="Research">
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
 * The top four tools (rank order from @/lib/tools) as a 2x2 text grid from 768px: name and year, the one sentence, "Open site". Under it a
 * link to all six on Work. The detail lines, load notes and source links stay on Work.
 */
export function Tools() {
  return (
    <Section title="Tools">
      <ul className="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2">
        {TOOLS.slice(0, 4).map((tool) => {
          return (
            <li key={tool.id} className="min-w-0 max-w-measure">
              <h3>
                <TitleWithYear title={tool.name} year={tool.year} />
              </h3>
              <p className="mt-1">{tool.sentence}</p>
              <p className="mt-2 type-small">
                <ExternalLink href={tool.open}>
                  Open site<span className="sr-only">: {tool.name}</span>
                </ExternalLink>
              </p>
            </li>
          );
        })}
      </ul>
      <p className="mt-8 type-small">
        <TextLink href="/work#tools">See all six tools</TextLink>
      </p>
    </Section>
  );
}

/**
 * Home's close: one plain invitation, then the address with Copy email, LinkedIn, GitHub and Résumé (PDF). The
 * page's only invitation (the hero states facts, the fact table lists the address without asking).
 */
export function Contact() {
  return (
    <Section title="Contact" id="contact">
      <p className="max-w-measure">
        If any of this interests you, or you&apos;d just like to talk, email me.
      </p>
      <ContactLinks />
    </Section>
  );
}
