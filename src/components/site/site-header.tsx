import Link from "next/link";

import { MobileMenu } from "@/components/site/mobile-menu";
import { NavLinks } from "@/components/site/nav-links";
import { ThemeButton } from "@/components/site/theme";
import { RESUME_LABEL, RESUME_PATH, SITE_NAME } from "@/lib/site";

/**
 * Site header (plan §5): static (not sticky), page-coloured, no bottom border. 64px desktop / 56px mobile.
 * Wordmark (home link) left; Work, Record, About, Résumé (PDF) and the theme button right; "Menu" below 768px.
 */
export function SiteHeader() {
  return (
    <header data-print="hide" className="site-container flex h-14 items-center justify-between gap-6 sm:h-16">
      <Link href="/" className="-mx-1 rounded-sm px-1 type-small font-semibold text-foreground">
        {SITE_NAME}
      </Link>
      <div className="hidden items-center gap-6 md:flex">
        <nav aria-label="Primary">
          <NavLinks />
        </nav>
        <a href={RESUME_PATH} className="nav-link rounded-sm type-small">
          {RESUME_LABEL}
        </a>
        <ThemeButton className="-mr-2.5 -ml-2" />
      </div>
      <MobileMenu className="md:hidden" />
    </header>
  );
}
