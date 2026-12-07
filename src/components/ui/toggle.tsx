"use client"

import * as React from "react"
import { Check } from "@phosphor-icons/react"
import { cva, type VariantProps } from "class-variance-authority"
import { Toggle as TogglePrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

/**
 * Toggle (plan §6). `outline` is the toggle chip: 32px, 4px radius, 1px border-strong, pressed = pale-green
 * wash. `segment` is used by <SegmentedControl> (toggle-group.tsx). aria-pressed drives the state.
 */
const toggleVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-sm type-small whitespace-nowrap select-none transition-[background-color,color,border-color] duration-120 ease-out disabled:cursor-not-allowed disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        outline:
          "h-8 border border-strong bg-transparent px-3 text-foreground hover:bg-accent data-[state=on]:bg-accent",
        segment:
          "h-8 border border-transparent px-3 text-muted-foreground hover:text-foreground data-[state=on]:border-strong data-[state=on]:bg-raised data-[state=on]:text-foreground",
      },
    },
    defaultVariants: {
      variant: "outline",
    },
  }
)

function Toggle({
  className,
  variant = "outline",
  ...props
}: React.ComponentProps<typeof TogglePrimitive.Root> & VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive.Root data-slot="toggle" className={cn(toggleVariants({ variant, className }))} {...props} />
  )
}

/**
 * Series toggle chip (Fig. 2 series on/off): an 8px series swatch before the label; when pressed the swatch
 * becomes a 14px Check in the series colour.
 * `<ToggleChip color="var(--series-2)" pressed={on} onPressedChange={setOn}>Strategy</ToggleChip>`
 */
function ToggleChip({
  color,
  children,
  className,
  ...props
}: Omit<React.ComponentProps<typeof TogglePrimitive.Root>, "color"> & { color: string }) {
  return (
    <TogglePrimitive.Root
      data-slot="toggle-chip"
      className={cn(toggleVariants({ variant: "outline" }), "group/chip pl-2.5", className)}
      {...props}
    >
      <span aria-hidden className="relative flex size-3.5 items-center justify-center" style={{ color }}>
        <span className="size-2 border-[1.5px] border-current group-data-[state=on]/chip:hidden" />
        <Check weight="bold" className="hidden size-3.5 group-data-[state=on]/chip:block" />
      </span>
      {children}
    </TogglePrimitive.Root>
  )
}

export { Toggle, ToggleChip, toggleVariants }
