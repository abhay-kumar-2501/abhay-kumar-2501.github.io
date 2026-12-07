import * as React from "react"
import { CaretDown, CaretUp, CaretUpDown } from "@phosphor-icons/react/dist/ssr"

import { cn } from "@/lib/utils"

/**
 * Table (plan §6): sunken header row (small 500, muted, sentence case), 1px decorative rules under body rows,
 * 12px vertical padding, tabular figures, no zebra, no outer border, no radius. Number columns: pass
 * className="text-right" on both the <TableHead> and its <TableCell>s.
 * For a simple data table use <DataTable> from src/components/content.
 */
function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div data-slot="table-container" className="relative w-full overflow-x-auto">
      <table data-slot="table" className={cn("w-full caption-bottom border-collapse tabular", className)} {...props} />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return <thead data-slot="table-header" className={cn("bg-sunken", className)} {...props} />
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return <tbody data-slot="table-body" className={className} {...props} />
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return <tfoot data-slot="table-footer" className={cn("font-medium", className)} {...props} />
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn("[tbody_&]:border-b [tbody_&]:border-border", className)}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      scope="col"
      className={cn("px-3 py-2 text-left align-bottom type-small whitespace-nowrap text-muted-foreground", className)}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return <td data-slot="table-cell" className={cn("px-3 py-3 align-top", className)} {...props} />
}

function TableCaption({ className, ...props }: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-3 text-left type-caption text-muted-foreground", className)}
      {...props}
    />
  )
}

/**
 * Sortable header control (Colophon): a ghost button with CaretUpDown / CaretUp / CaretDown 14px.
 * Put it inside <TableHead aria-sort={…}>; the parent client component owns the sort state.
 */
function TableSortButton({
  direction,
  className,
  children,
  ...props
}: React.ComponentProps<"button"> & { direction: "ascending" | "descending" | "none" }) {
  const Icon = direction === "ascending" ? CaretUp : direction === "descending" ? CaretDown : CaretUpDown
  return (
    <button
      type="button"
      data-slot="table-sort-button"
      className={cn(
        "-mx-1 inline-flex items-center gap-1 rounded-sm px-1 type-small text-muted-foreground transition-colors duration-120 hover:text-foreground [th.text-right_&]:flex-row-reverse",
        direction !== "none" && "text-foreground",
        className
      )}
      {...props}
    >
      {children}
      <Icon aria-hidden className="size-3.5" />
    </button>
  )
}

export { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow, TableSortButton }
