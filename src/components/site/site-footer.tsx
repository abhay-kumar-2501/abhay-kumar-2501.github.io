import Link from "next/link";

import { PROFILES, ProfileLink } from "@/components/site/contact";
import { ResumeLink } from "@/components/site/resume";
import { EMAIL_HREF, LOCATION, CURRENTLY, SITE_NAME, SITE_UPDATED_LABEL } from "@/lib/site";

const linkClass = "nav-link inline-flex items-center gap-1.5 rounded-sm py-1";

/**
 * Site footer: one muted block under an accountant's double rule. Name, place and CURRENTLY.statusLine ("Open to opportunities", plain text),
 * then "Updated Month YYYY" (the last commit, SITE_UPDATED_LABEL) on the left; the CURRENTLY line carries
 * `data-now-as-of` so postbuild can warn when CURRENTLY is old. Links on the right: Email, Résumé (PDF) and Colophon as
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
          <p data-now-as-of={CURRENTLY.asOf}>{CURRENTLY.statusLine}</p>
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
              <ResumeLink tone="nav" className="inline-flex py-1" />
            </li>
            <li>
              <Link href="/colophon" className={linkClass}>
                Colophon
              </Link>
            </li>
            {PROFILES.map((p) => (
              <li key={p.label}>
                <ProfileLink profile={p} className={linkClass} />
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
