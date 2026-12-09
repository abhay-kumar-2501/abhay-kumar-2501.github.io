"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { NAV_ITEMS } from "@/lib/site";
import { cn } from "@/lib/utils";

/** "page" on the item's own page, "section" below it (/work/sentiment is in Work), else null. */
function currentness(pathname: string, href: string): "page" | "section" | null {
  if (pathname === href) return "page";
  return pathname.startsWith(`${href}/`) ? "section" : null;
}

/**
 * Primary nav links. States come from the `nav-link` utility: muted, ink on hover, and the current page ink with
 * a 2px green underline 6px below the baseline. Only the exact page gets `aria-current="page"`; on a page below an
 * item (/work/sentiment) the item says `aria-current="true"` and gets the same look from classes here, since the
 * utility keys on "page". `size="lg"` is the mobile menu's column.
 */
export function NavLinks({ size = "sm", onNavigate }: { size?: "sm" | "lg"; onNavigate?: () => void }) {
  const pathname = usePathname() ?? "/";
  return (
    <ul className={cn(size === "sm" ? "flex items-center gap-6" : "flex flex-col")}>
      {NAV_ITEMS.map((item) => {
        const current = currentness(pathname, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={current === "page" ? "page" : current === "section" ? "true" : undefined}
              onClick={onNavigate}
              className={cn(
                "nav-link rounded-sm",
                current === "section" && "text-foreground underline",
                size === "sm" ? "type-small" : "flex py-3 type-small"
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
