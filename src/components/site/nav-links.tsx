"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { NAV_ITEMS } from "@/lib/site";
import { cn } from "@/lib/utils";

/** True for the item's own page and anything below it (/work/sentiment counts as Work). */
export function isCurrent(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Primary nav links with the current-page state (ink + 2px green underline 6px below the baseline).
 * `size="lg"` is the mobile menu's h3-size column.
 */
export function NavLinks({ size = "sm", onNavigate }: { size?: "sm" | "lg"; onNavigate?: () => void }) {
  const pathname = usePathname() ?? "/";
  return (
    <ul className={cn(size === "sm" ? "flex items-center gap-6" : "flex flex-col")}>
      {NAV_ITEMS.map((item) => {
        const current = isCurrent(pathname, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={current ? "page" : undefined}
              onClick={onNavigate}
              className={cn(
                "nav-link rounded-sm decoration-primary decoration-2 underline-offset-[6px] aria-[current=page]:text-foreground aria-[current=page]:underline",
                size === "sm" ? "type-small" : "flex py-2 type-h3"
              )}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
