"use client"

import * as React from "react"
import { RadioGroup as RadioGroupPrimitive } from "radix-ui"

import { toggleVariants } from "@/components/ui/toggle"
import { cn } from "@/lib/utils"

/**
 * Segmented control. A sunken 4px-radius track with 2px padding; items are 32px, small, muted; the selected
 * item is raised, ink, with a 1px border-strong outline. No sliding pill.
 *
 * Built on Radix RadioGroup, so it follows the radio pattern: one tab stop (the selected item), arrow keys move
 * the selection with focus, and the selection can never become empty.
 * `<SegmentedControl aria-label="Step" value={step} onValueChange={setStep}
 *    options={[{ value: "validation", label: "Validation" }, { value: "holdout", label: "Holdout" }]} />`
 */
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
    <RadioGroupPrimitive.Root
      data-slot="segmented-control"
      orientation="horizontal"
      value={value}
      onValueChange={(v) => {
        if (v) onValueChange(v as T)
      }}
      className={cn("inline-flex w-fit items-center gap-0.5 rounded-sm bg-sunken p-0.5", className)}
      {...props}
    >
      {options.map((o) => (
        <RadioGroupPrimitive.Item
          key={o.value}
          value={o.value}
          disabled={o.disabled}
          data-slot="segmented-control-item"
          // Selection follows focus. Radix selects on arrow focus only while the key is still down, so a quick
          // tap could move focus without selecting; Tab always lands on the selected item, so this is a no-op then.
          onFocus={() => {
            if (o.value !== value) onValueChange(o.value)
          }}
          className={cn(
            toggleVariants({ variant: "segment" }),
            "rounded-none",
            "data-[state=checked]:border-strong data-[state=checked]:bg-raised data-[state=checked]:text-foreground"
          )}
        >
          {o.label}
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroupPrimitive.Root>
  )
}

export { SegmentedControl }
