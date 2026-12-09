import Link from "next/link";

import { MobileMenu } from "@/components/site/mobile-menu";
import { NavLinks } from "@/components/site/nav-links";
import { ResumeLink } from "@/components/site/resume";
import { StatusLine } from "@/components/site/status-line";
import { ThemeButton } from "@/components/site/theme";
import { SITE_NAME } from "@/lib/site";

/**
 * Site header: static (not sticky), page-coloured, no bottom border. 64px desktop / 56px mobile.
 * Left: the wordmark (home link), then the status line (StatusLine, from 768px). Right: Work, Experience, About,
 * Résumé (PDF) and the theme button; "Menu" below 768px (the status line's text sits in its sheet). The wordmark to
 * status-line gap is 16px from 768 to 1023px (24px from 1024px) so the line keeps about 30px clear of "Work" at 768.
 */
export function SiteHeader() {
  return (
    <header data-print="hide" className="site-container flex h-14 items-center justify-between gap-6 sm:h-16">
      <div className="flex min-w-0 items-center gap-6 md:gap-4 lg:gap-6">
        <Link href="/" className="-mx-1 shrink-0 rounded-sm px-1 font-serif type-h3 text-foreground">
          {SITE_NAME}
        </Link>
        <StatusLine className="hidden md:inline-flex" />
      </div>
      <div className="hidden shrink-0 items-center gap-6 md:flex">
        <nav aria-label="Primary">
          <NavLinks />
        </nav>
        <ResumeLink tone="quiet" className="type-small" />
        <ThemeButton className="-mr-2.5 -ml-2" />
      </div>
      <MobileMenu className="md:hidden" />
    </header>
  );
}
