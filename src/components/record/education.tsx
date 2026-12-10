import { DefinitionList } from "@/components/content/definition-list";
import { TextLink } from "@/components/content/links";
import { NOW } from "@/lib/site";

import { HONORS } from "./data";

/** Education: the degrees, dates, honors and coursework, as a label and value list. */

/** The honors in one comma-joined line, from HONORS, with the Dean's List semesters as a range. */
const [DEANS_LIST, ...AWARDS] = HONORS;
const HONORS_LINE = [`${DEANS_LIST} (Fall 2024 to Spring 2026)`, ...AWARDS].join(", ");

function Lines({ items }: { items: readonly React.ReactNode[] }) {
  return (
    <ul className="space-y-1">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

export function Education() {
  return (
    <div>
      <h3 className="type-h3">The Pennsylvania State University</h3>
      <p className="mt-1 text-muted-foreground">University Park, PA</p>
      <DefinitionList
        className="mt-6"
        items={[
          {
            label: "Degrees",
            value: (
              <Lines
                items={[
                  "B.S. Finance, Smeal College of Business",
                  "B.S. Economics, College of the Liberal Arts (STEM-designated)",
                ]}
              />
            ),
          },
          { label: "Graduation", value: <span className="tabular">May 2028 (expected)</span> },
          { label: "Cumulative GPA", value: <span>3.99 of 4.00</span> },
          { label: "Honors", value: <span className="tabular">{HONORS_LINE}</span> },
          {
            label: "Coursework",
            value: (
              <Lines
                items={[
                  "Corporation Finance",
                  "Financial Management of the Business Enterprise",
                  "Security Analysis and Portfolio Management",
                  <TextLink key="dsf" href="/work/sentiment">
                    Data Science for Finance
                  </TextLink>,
                  "Strategy",
                  "Lean Six Sigma",
                ]}
              />
            ),
          },
          // The next term's courses are NOW.studying, the same list About shows.
          { label: NOW.term, value: <Lines items={NOW.studying} /> },
        ]}
      />
    </div>
  );
}
