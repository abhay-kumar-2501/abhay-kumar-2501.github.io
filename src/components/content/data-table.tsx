import type { ReactNode } from "react";

import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type Column<Row> = {
  key: string;
  header: ReactNode;
  /** Number columns: right-aligned, tabular. */
  numeric?: boolean;
  cell: (row: Row) => ReactNode;
  /** This column names the row: its cells render as <th scope="row"> (normally the first column). */
  rowHeader?: boolean;
  className?: string;
};

/**
 * A plain data table on the restyled shadcn Table (sunken header, decorative row rules, tabular figures).
 * The caption names the table for screen readers; pass `captionHidden` when a visible heading already names it.
 * Mark the column that names each row with `rowHeader`. For sorting, compose Table + TableSortButton instead.
 * `<DataTable caption="Skills" columns={[{ key: "tool", header: "Tool", rowHeader: true, cell: (r) => r.tool },
 *    { key: "years", header: "Years", numeric: true, cell: (r) => r.years }]} rows={rows} rowKey={(r) => r.tool} />`
 */
export function DataTable<Row>({
  columns,
  rows,
  rowKey,
  caption,
  captionHidden = false,
  className,
}: {
  columns: readonly Column<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row, index: number) => string;
  caption?: ReactNode;
  /** Keep the caption for assistive tech only. */
  captionHidden?: boolean;
  className?: string;
}) {
  return (
    <Table className={className}>
      {caption && <TableCaption className={cn(captionHidden && "sr-only")}>{caption}</TableCaption>}
      <TableHeader>
        <TableRow>
          {columns.map((c) => (
            <TableHead key={c.key} className={cn(c.numeric && "text-right", c.className)}>
              {c.header}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row, i) => (
          <TableRow key={rowKey(row, i)}>
            {columns.map((c) =>
              c.rowHeader ? (
                <th
                  key={c.key}
                  scope="row"
                  className={cn("px-3 py-3 text-left align-top font-medium", c.numeric && "text-right", c.className)}
                >
                  {c.cell(row)}
                </th>
              ) : (
                <TableCell key={c.key} className={cn(c.numeric && "text-right", c.className)}>
                  {c.cell(row)}
                </TableCell>
              )
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
