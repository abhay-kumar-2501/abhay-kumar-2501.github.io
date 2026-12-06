import { TextLink } from "@/components/content/links";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { ALSO, HONORS, SKILLS } from "./data";

/** Notes: honors, skills and the rest (old Notes 1–3; Note 4, the constellation, is cut). */
export function Notes() {
  return (
    <div className="grid gap-12 md:grid-cols-2 md:gap-x-6 lg:grid-cols-3">
      <div className="min-w-0">
        <h3 className="type-h3">Honors</h3>
        <ul className="mt-4 divide-y divide-border border-y border-border">
          {HONORS.map((h) => (
            <li key={h} className="py-3">
              {h}
            </li>
          ))}
        </ul>
      </div>

      <div className="min-w-0">
        <h3 className="type-h3">Skills</h3>
        <Table className="mt-4">
          <TableCaption className="sr-only">Technical skills and stated scope</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Tool</TableHead>
              <TableHead scope="col">As stated on résumé</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {SKILLS.map((s) => (
              <TableRow key={s.tool}>
                <th scope="row" className="px-3 py-3 text-left align-top font-normal">
                  {s.tool}
                </th>
                <TableCell>
                  {s.scope ?? (
                    <>
                      <span aria-hidden className="text-subtle">
                        —
                      </span>
                      <span className="sr-only">No scope stated</span>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="min-w-0">
        <h3 className="type-h3">Also</h3>
        <dl className="mt-4 divide-y divide-border border-y border-border">
          {ALSO.map((a) => (
            <div key={a.title} className="py-3">
              <dt className="font-semibold">{a.title}</dt>
              <dd className="mt-1 text-muted-foreground">{a.text}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 type-small">
          <TextLink href="/work#also-on-file">Also on file, on the Work page</TextLink>
        </p>
      </div>
    </div>
  );
}
