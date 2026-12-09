"use client"

import * as React from "react"
import { Popover as PopoverPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"

/**
 * Popover: footnotes and the phone menu card. Raised surface with a hairline `border-border` edge (in dark the
 * elevation's own ring alone is too faint against the ground), 8px radius, floating shadow, caption text (unless the
 * caller passes its own type-*), max 360px wide, fades in 150ms, out 100ms. For footnote markers use <FootnoteRef>
 * from src/components/content, and for the phone menu <NavMenu> from src/components/site/nav-pill, not this
 * directly. The menu card passes `fade={false}` and brings its own grow and shrink (`animate-unfold` /
 * `animate-fold`, globals.css).
 */
function Popover({ ...props }: React.ComponentProps<typeof PopoverPrimitive.Root>) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />
}

function PopoverTrigger({ ...props }: React.ComponentProps<typeof PopoverPrimitive.Trigger>) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}

function PopoverClose({ ...props }: React.ComponentProps<typeof PopoverPrimitive.Close>) {
  return <PopoverPrimitive.Close data-slot="popover-close" {...props} />
}

function PopoverAnchor({ ...props }: React.ComponentProps<typeof PopoverPrimitive.Anchor>) {
  return <PopoverPrimitive.Anchor data-slot="popover-anchor" {...props} />
}

function PopoverContent({
  className,
  align = "start",
  sideOffset = 6,
  collisionPadding = 16,
  fade = true,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Content> & {
  /** The default 150ms in / 100ms out fade. The menu card turns it off and brings its own (`cn` does not merge
   *  classes, so two `animate-*` on one state would fight). */
  fade?: boolean
}) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        className={cn(
          "z-50 flex w-[min(360px,calc(100dvw-2rem))] flex-col gap-2 rounded-lg border border-border bg-raised p-4 text-foreground shadow-float",
          fade &&
            "data-open:animate-in data-open:fade-in-0 data-open:duration-150 data-closed:animate-out data-closed:fade-out-0 data-closed:duration-100",
          // caption text unless the caller sets its own type-* (two type-* on one element never stack well)
          !/(^|\s)type-/.test(className ?? "") && "type-caption",
          className
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  )
}

export { Popover, PopoverAnchor, PopoverClose, PopoverContent, PopoverTrigger }
