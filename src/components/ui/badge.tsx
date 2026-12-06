import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Badge (plan §6). The site has exactly one: "Illustrative", in the header of figures whose data is not the
 * study's. 4px radius, 1px border-strong, caption size, muted. Tag pills are not used anywhere.
 * Use <IllustrativeBadge /> rather than writing the label by hand.
 */
function Badge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="badge"
      className={cn(
        "inline-flex h-[1.375rem] w-fit shrink-0 items-center rounded-sm border border-strong px-1.5 type-caption whitespace-nowrap text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}

function IllustrativeBadge({ className }: { className?: string }) {
  return <Badge className={className}>Illustrative</Badge>
}

export { Badge, IllustrativeBadge }
