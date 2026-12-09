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
 * Primary nav links. States come from the `nav-link` utility: muted, ink on hover, and the current page ink with
 * a 2px green underline 6px below the baseline. `size="lg"` is the mobile menu's column.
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
              className={cn("nav-link rounded-sm", size === "sm" ? "type-small" : "flex py-2 type-h3")}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
