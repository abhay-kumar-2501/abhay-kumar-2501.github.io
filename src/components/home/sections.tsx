import { ExternalLink } from "@/components/content/links";
import { Section } from "@/components/content/section";
import { CaseList } from "@/components/work/case-list";
import { toolById } from "@/lib/tools";
import { HOME_TOOLS } from "./content";

/** The two case studies, the same list as on Work. */
export function CaseStudies() {
  return (
    <Section title="Case studies">
      <CaseList />
    </Section>
  );
}

/**
 * The six tools as a two-column text list from 768px: name, the one sentence, "Open site". The detail lines, load
 * notes and source links stay on Work.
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
              </p>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
