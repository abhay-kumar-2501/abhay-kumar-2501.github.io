import { HONORS, SKILLS } from "./data";

/** Honors and skills. The skills are one line, in the résumé's wording. */
export function Notes() {
  return (
    <div className="grid gap-12 md:grid-cols-2 md:gap-x-6">
      <div className="min-w-0">
        <h3 className="type-h4">Honors</h3>
        <ul className="mt-4 divide-y divide-border border-y border-border">
          {HONORS.map((h) => (
            <li key={h} className="py-3">
              {h}
            </li>
          ))}
        </ul>
      </div>

      <div className="min-w-0">
        <h3 className="type-h4">Skills</h3>
        <p className="mt-4 max-w-measure border-y border-border py-3">{SKILLS}</p>
      </div>
    </div>
  );
}
