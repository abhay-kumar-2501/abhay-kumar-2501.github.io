import { DefinitionList } from "@/components/content/definition-list";
import { TextLink } from "@/components/content/links";

/** Education (plan §5 Record wireframe). Every fact from record.html's statement block, as text. */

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
          { label: "Cumulative GPA", value: <span className="tabular">3.99 of 4.00</span> },
          {
            label: "Dean’s List",
            value: (
              <span className="tabular">4 of 4 semesters: Fall 2024, Spring 2025, Fall 2025, Spring 2026</span>
            ),
          },
          {
            label: "Coursework completed",
            value: (
              <Lines
                items={[
                  "Corporation Finance",
                  "Financial Management of the Business Enterprise",
                  <TextLink key="dsf" href="/work/sentiment">
                    Data Science for Finance
                  </TextLink>,
                ]}
              />
            ),
          },
          {
            label: "Coursework in progress",
            value: <Lines items={["Security Analysis & Portfolio Management", "Game Theory", "Lean Six Sigma"]} />,
          },
          { label: "Invitation", value: "Spring 2027: Invited to the Corporate Finance Bootcamp" },
        ]}
      />
    </div>
  );
}
