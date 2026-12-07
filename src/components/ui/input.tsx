import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Text field: 36px, 1px border-strong, 4px radius, raised fill. The site has no forms; this exists for
 * read-only fields such as the live window's URL bar.
 */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-9 w-full min-w-0 rounded-sm border border-strong bg-raised px-3 type-small font-normal text-foreground placeholder:text-subtle read-only:bg-sunken disabled:cursor-not-allowed disabled:opacity-45",
        className
      )}
      {...props}
    />
  )
}

export { Input }
