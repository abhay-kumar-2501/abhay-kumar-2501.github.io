import type { ReactNode } from "react";

import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type Column<Row> = {
  key: string;
  header: ReactNode;
  /** Number columns: right-aligned, tabular. */
  numeric?: boolean;
  cell: (row: Row) => ReactNode;
  className?: string;
};

/**
 * A plain data table on the restyled shadcn Table (sunken header, decorative row rules, tabular figures).
 * For sorting (Colophon), compose Table + TableSortButton in a client component instead.
 * `<DataTable caption="Skills" columns={[{ key: "tool", header: "Tool", cell: (r) => r.tool },
 *    { key: "years", header: "Years", numeric: true, cell: (r) => r.years }]} rows={rows} rowKey={(r) => r.tool} />`
 */
export function DataTable<Row>({
  columns,
  rows,
  rowKey,
  caption,
  className,
}: {
  columns: readonly Column<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row, index: number) => string;
  caption?: ReactNode;
  className?: string;
}) {
  return (
    <Table className={className}>
      {caption && <TableCaption>{caption}</TableCaption>}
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
            {columns.map((c) => (
              <TableCell key={c.key} className={cn(c.numeric && "text-right", c.className)}>
                {c.cell(row)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
