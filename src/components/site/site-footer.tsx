import Link from "next/link";
import { GithubLogo, LinkedinLogo } from "@phosphor-icons/react/dist/ssr";

import { ResumeLink } from "@/components/site/resume";
import { EMAIL_HREF, GITHUB_URL, LINKEDIN_URL, LOCATION, NOW, SITE_NAME, SITE_UPDATED_LABEL } from "@/lib/site";

const linkClass = "nav-link inline-flex items-center gap-1.5 rounded-sm py-1";

/** LinkedIn and GitHub: each leads with its monochrome Phosphor logo, the only brand marks on the site. */
const PROFILES = [
  { href: LINKEDIN_URL, label: "LinkedIn", Icon: LinkedinLogo },
  { href: GITHUB_URL, label: "GitHub", Icon: GithubLogo },
] as const;

/**
 * Site footer: one muted block under an accountant's double rule. Name, place and NOW.line ("Open to opportunities", plain text),
 * then "Updated Month YYYY" (the last commit, SITE_UPDATED_LABEL) on the left; the NOW line carries
 * `data-now-as-of` so postbuild can warn when NOW is old. Links on the right: Email, Résumé (PDF) and Colophon as
 * text, then LinkedIn and GitHub with their logo (16px, regular, currentColor, aria-hidden, 6px before the word).
 * On mobile the links fill two columns top to bottom, so the two with logos share the second column and every
 * column starts on one edge. LinkedIn, GitHub and the résumé open in a new tab (said in hidden text).
 */
export function SiteFooter() {
  return (
    <footer data-print="hide" className="site-container mt-section">
      <div className="flex rule-t [--rule-color:var(--border-strong)] [--rule-style:double] [--rule-width:3px] flex-col gap-6 py-12 type-small text-muted-foreground md:flex-row md:items-start md:justify-between">
        <div>
          <p className="font-serif type-h3 text-foreground">{SITE_NAME}</p>
          <p className="mt-1">{LOCATION}</p>
          <p data-now-as-of={NOW.asOf}>{NOW.line}</p>
          <p className="type-caption">{SITE_UPDATED_LABEL}</p>
        </div>
        <nav aria-label="Footer">
          <ul className="grid grid-flow-col grid-cols-2 grid-rows-3 gap-x-6 gap-y-1 md:flex md:flex-wrap md:gap-x-6">
            <li>
              <a href={EMAIL_HREF} className={linkClass}>
                Email
              </a>
            </li>
            <li>
              <ResumeLink tone="quiet" className="inline-flex py-1" />
            </li>
            <li>
              <Link href="/colophon" className={linkClass}>
                Colophon
              </Link>
            </li>
            {PROFILES.map(({ href, label, Icon }) => (
              <li key={label}>
                <a href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>
                  <Icon aria-hidden className="size-4 shrink-0" />
                  {label}
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
