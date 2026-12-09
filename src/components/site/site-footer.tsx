import Link from "next/link";

import { ResumeLink } from "@/components/site/resume";
import { EMAIL_HREF, GITHUB_URL, LINKEDIN_URL, LOCATION, NOW, SITE_NAME, SITE_UPDATED_LABEL } from "@/lib/site";

const linkClass = "nav-link inline-flex rounded-sm py-1";

const LINKS = [
  { href: EMAIL_HREF, label: "Email", external: false },
  { href: LINKEDIN_URL, label: "LinkedIn", external: true },
  { href: GITHUB_URL, label: "GitHub", external: true },
] as const;

/**
 * Site footer: one muted block under a 1px rule. Name, place and NOW.line ("Open to opportunities", plain text),
 * then "Updated Month YYYY" (the last commit, SITE_UPDATED_LABEL) on the left; the NOW line carries
 * `data-now-as-of` so postbuild can warn when NOW is old; text-only links on the right (no icons). On mobile the links wrap into two
 * columns under the name. LinkedIn, GitHub and the résumé open in a new tab (said in hidden text).
 */
export function SiteFooter() {
  return (
    <footer data-print="hide" className="site-container mt-section">
      <div className="flex rule-t flex-col gap-6 py-12 type-small text-muted-foreground md:flex-row md:items-start md:justify-between">
        <div>
          <p className="font-serif type-h3 text-foreground">{SITE_NAME}</p>
          <p className="mt-1">{LOCATION}</p>
          <p data-now-as-of={NOW.asOf}>{NOW.line}</p>
          <p className="type-caption">{SITE_UPDATED_LABEL}</p>
        </div>
        <nav aria-label="Footer">
          <ul className="grid grid-cols-2 gap-x-6 gap-y-1 md:flex md:flex-wrap md:gap-x-6">
            {LINKS.map((l) => (
              <li key={l.label}>
                <a
                  href={l.href}
                  className={linkClass}
                  {...(l.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                >
                  {l.label}
                  {l.external && <span className="sr-only"> (opens in a new tab)</span>}
                </a>
              </li>
            ))}
            <li>
              <ResumeLink tone="quiet" className="inline-flex py-1" />
            </li>
            <li>
              <Link href="/colophon" className={linkClass}>
                Colophon
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
