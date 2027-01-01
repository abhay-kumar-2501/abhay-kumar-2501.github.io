/**
 * Education in one line: the degrees, the university, the expected graduation and the GPA. The colleges are named
 * on About; the honors, the coursework and the skills are on the résumé.
 */
export function Education() {
  return (
    <p className="max-w-measure">
      {/* No-break spaces keep each degree and the GPA whole on a phone. */}
      B.S.{" "}Finance and B.S.{" "}Economics, The Pennsylvania State University,{" "}
      <span className="whitespace-nowrap tabular">May 2028 (expected)</span>,{" "}
      <span className="whitespace-nowrap tabular">GPA 3.99 of 4.00</span>
    </p>
  );
}
