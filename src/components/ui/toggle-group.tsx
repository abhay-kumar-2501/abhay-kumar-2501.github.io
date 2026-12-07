"use client"

import * as React from "react"
import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui"

import { toggleVariants } from "@/components/ui/toggle"
import { cn } from "@/lib/utils"

/**
 * Segmented control (plan §6; Fig. 1's four steps, Fig. 2's view switch). A sunken 4px-radius track with 2px
 * padding; items are 32px, small 500, muted; the selected item is raised, ink, with a 1px border-strong outline.
 * No sliding pill. Arrow keys move between items (Radix roving focus).
 *
 * Prefer <SegmentedControl>: it never lets the selection become empty.
 * `<SegmentedControl aria-label="Step" value={step} onValueChange={setStep}
 *    options={[{ value: "validate", label: "Validate" }, { value: "holdout", label: "Holdout" }]} />`
 */
function ToggleGroup({
  className,
  children,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Root>) {
  return (
    <ToggleGroupPrimitive.Root
      data-slot="toggle-group"
      className={cn("inline-flex w-fit items-center gap-0.5 rounded-sm bg-sunken p-0.5", className)}
      {...props}
    >
      {children}
    </ToggleGroupPrimitive.Root>
  )
}

function ToggleGroupItem({ className, ...props }: React.ComponentProps<typeof ToggleGroupPrimitive.Item>) {
  return (
    <ToggleGroupPrimitive.Item
      data-slot="toggle-group-item"
      className={cn(toggleVariants({ variant: "segment" }), className)}
      {...props}
    />
  )
}

type SegmentedOption<T extends string> = { value: T; label: React.ReactNode; disabled?: boolean }

function SegmentedControl<T extends string>({
  options,
  value,
  onValueChange,
  className,
  ...props
}: {
  options: readonly SegmentedOption<T>[]
  value: T
  onValueChange: (value: T) => void
  className?: string
  "aria-label"?: string
  "aria-labelledby"?: string
}) {
  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={(v) => {
        if (v) onValueChange(v as T)
      }}
      className={className}
      {...props}
    >
      {options.map((o) => (
        <ToggleGroupItem key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export { SegmentedControl, ToggleGroup, ToggleGroupItem }
