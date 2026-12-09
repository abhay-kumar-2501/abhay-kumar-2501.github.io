import Link from "next/link";

import { NavMenu, NavPill } from "@/components/site/nav-pill";
import { ResumeLink } from "@/components/site/resume";
import { ThemeButton } from "@/components/site/theme";
import { SITE_NAME } from "@/lib/site";

/**
 * Site header: static (not sticky), page-coloured, no bottom border. 64px desktop / 56px mobile.
 * From 768px, three columns `minmax(0,1fr) auto minmax(0,1fr)` (side columns forced equal): the wordmark (home link) left, the nav pill (Work, Experience, About)
 * at the true centre of the row, Résumé (PDF) and the theme button right. Below 768px, two columns: the wordmark
 * left and the phone pill right, which names the current page and opens the menu card (NavMenu; the theme switch
 * lives in the card there).
 */
export function SiteHeader() {
  return (
    <header
      data-print="hide"
      className="site-container grid h-14 grid-cols-[1fr_auto] items-center gap-x-2 sm:h-16 sm:gap-x-6 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
    >
      <Link
        href="/"
        className="-mx-1 justify-self-start rounded-sm px-1 font-serif whitespace-nowrap type-h3 text-foreground"
      >
        {SITE_NAME}
      </Link>
      <NavPill className="hidden md:block" />
      <div className="flex items-center justify-end">
        <div className="hidden items-center gap-6 md:flex">
          <ResumeLink tone="quiet" className="whitespace-nowrap type-small" />
          <ThemeButton className="-mr-2.5 -ml-2" />
        </div>
        <NavMenu className="md:hidden" />
      </div>
    </header>
  );
}
