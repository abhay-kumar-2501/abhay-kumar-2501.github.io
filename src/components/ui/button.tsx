import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

/**
 * Button. Three variants only:
 * - primary: green fill, one per view at most ("Check my line", "Download résumé (PDF)").
 * - outline: 1px border-strong, transparent.
 * - ghost: the text button. Green label, underline on hover, 32px tall with a 40px hit area
 *   ("Try it here", "Copy email", "Request by email", pager links).
 * Sizes: default (44px), icon (40x40, icon-only; give it aria-label + Tooltip), icon-sm (32x32).
 * Ghost + icon sizes render as a quiet ink icon with the pale hover wash instead of an underline.
 * Labels: type-small at 600, verb first, sentence case, no arrows. Icons: Phosphor, 20px in primary/outline and
 * icon buttons, 16px in ghost. 4px radius.
 */
const buttonVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center gap-2 rounded-sm whitespace-nowrap type-small font-semibold select-none transition-[background-color,color,border-color,text-decoration-color] duration-120 ease-out active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45 aria-disabled:cursor-not-allowed aria-disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-primary text-primary-foreground hover:bg-[color-mix(in_oklch,var(--primary)_88%,var(--foreground))] disabled:hover:bg-primary",
        outline:
          "border border-strong bg-transparent text-foreground hover:bg-accent disabled:hover:bg-transparent",
        ghost:
          "text-primary decoration-1 underline-offset-[0.2em] hover:underline after:absolute after:-inset-1 disabled:hover:no-underline",
      },
      size: {
        default: "h-11 px-4 [&_svg:not([class*='size-'])]:size-5",
        icon: "size-10 [&_svg:not([class*='size-'])]:size-5",
        "icon-sm": "size-8 [&_svg:not([class*='size-'])]:size-[18px]",
      },
    },
    compoundVariants: [
      {
        variant: "ghost",
        size: "default",
        className: "h-8 px-1 [&_svg:not([class*='size-'])]:size-4",
      },
      {
        variant: "ghost",
        size: ["icon", "icon-sm"],
        className:
          "text-muted-foreground after:hidden hover:bg-accent hover:text-foreground hover:no-underline",
      },
    ],
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "primary",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      type={asChild ? undefined : (props.type ?? "button")}
      {...props}
    />
  )
}

export { Button }
