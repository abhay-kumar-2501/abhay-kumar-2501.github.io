"use client"

import { CheckCircle, WarningCircle } from "@phosphor-icons/react"
import { Toaster as Sonner, type ToasterProps } from "sonner"

import { useTheme } from "@/components/site/theme"

/**
 * Toast (plan §6): bottom-left, 8px radius, raised surface, floating shadow, 4s. Mounted once in the root layout.
 * Call `toast.success("Copied email address")` from "sonner". Messages are sentence case, no exclamation marks.
 */
function Toaster(props: ToasterProps) {
  const { theme } = useTheme()
  return (
    <Sonner
      theme={theme}
      position="bottom-left"
      duration={4000}
      gap={8}
      offset={24}
      mobileOffset={16}
      icons={{
        success: <CheckCircle aria-hidden className="size-4 text-primary" />,
        error: <WarningCircle aria-hidden className="size-4 text-data-negative" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "flex w-[min(356px,calc(100vw-2rem))] items-center gap-2 rounded-lg bg-raised px-4 py-3 type-small text-foreground shadow-float",
          icon: "flex size-4 shrink-0 items-center",
          title: "font-medium",
          description: "type-caption text-muted-foreground",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
