import { SKILLS } from "./data";

/** Skills: one line, in the résumé's wording. The honors sit in Education. */
export function Notes() {
  return <p className="max-w-measure">{SKILLS}</p>;
}
