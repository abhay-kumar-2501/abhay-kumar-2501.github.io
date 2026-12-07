import type { ComponentProps, ElementType } from "react";

import { cn } from "@/lib/utils";

/**
 * Page container: 1200px of content, gutters 20 / 32 / 48px (<640 / 640–1023 / ≥1024). The root layout already
 * wraps every page in one, so pages only need this for full-bleed sections that step outside it.
 * Same thing as the `site-container` utility.
 */
export function Container({
  as: Comp = "div",
  className,
  ...props
}: ComponentProps<"div"> & { as?: ElementType }) {
  return <Comp className={cn("site-container", className)} {...props} />;
}

/**
 * 12-column grid (24px gap ≥1024, 16px below; one column under 768px). Place children with md:/lg: col utilities,
 * e.g. reading column `md:col-span-7`, figure `md:col-span-12`, rail `lg:col-span-3`.
 * Same thing as the `site-grid` utility.
 * `<Grid><div className="md:col-span-7">…</div><aside className="md:col-start-9 md:col-span-4">…</aside></Grid>`
 */
export function Grid({ as: Comp = "div", className, ...props }: ComponentProps<"div"> & { as?: ElementType }) {
  return <Comp className={cn("site-grid", className)} {...props} />;
}
