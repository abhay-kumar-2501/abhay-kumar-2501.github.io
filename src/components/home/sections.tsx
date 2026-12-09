import { ExternalLink } from "@/components/content/links";
import { Section } from "@/components/content/section";
import { CaseList } from "@/components/work/case-list";
import { TOOLS } from "@/lib/tools";

/** The two case studies, the same list as on Work. */
export function CaseStudies() {
  return (
    <Section title="Case studies">
      <CaseList />
    </Section>
  );
}

/**
 * The six tools as a two-column text list from 768px: name, the one sentence from @/lib/tools, "Open site". The detail lines, load
 * notes and source links stay on Work.
 */
export function Tools() {
  return (
    <Section title="Tools">
      <ul className="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-2">
        {TOOLS.map((tool) => {
          return (
            <li key={tool.id} className="min-w-0 max-w-measure">
              <h3>{tool.name}</h3>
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
    </Section>
  );
}
