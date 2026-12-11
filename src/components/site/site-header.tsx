import { HeaderResume, Wordmark } from "@/components/site/header-parts";
import { NavMenu, NavPill } from "@/components/site/nav-pill";
import { ThemeButton } from "@/components/site/theme";

/**
 * Site header: static (not sticky), page-coloured, no bottom border. 64px desktop / 56px mobile.
 * From 768px, three columns `minmax(0,1fr) auto minmax(0,1fr)` (side columns forced equal): the wordmark (home link) left, the nav pill (Home, Work, Experience, About)
 * at the true centre of the row, Résumé (PDF) and the theme button right. Below 768px, two columns: the wordmark
 * left and the phone pill right, which names the current page and opens the menu card (NavMenu; the theme switch
 * lives in the card there). On Home the wordmark and the Résumé (PDF) link stay in place but are hidden and faded
 * on the page change's timing (header-parts.tsx), so the left cell is empty there and nothing shifts.
 */
export function SiteHeader() {
  return (
    <header
      data-print="hide"
      className="site-container grid h-14 grid-cols-[1fr_auto] items-center gap-x-2 sm:h-16 sm:gap-x-6 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
    >
      <Wordmark />
      <NavPill className="hidden md:block" />
      <div className="flex items-center justify-end">
        <div className="hidden items-center gap-6 md:flex">
          <HeaderResume />
          <ThemeButton className="-mr-2.5 -ml-2" />
        </div>
        <NavMenu className="md:hidden" />
      </div>
    </header>
  );
}
