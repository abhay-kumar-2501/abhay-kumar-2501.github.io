import Link from "next/link";

import { ResumeLink } from "@/components/site/resume";
import { EMAIL_HREF, GITHUB_URL, LINKEDIN_URL, LOCATION, SITE_NAME, SITE_UPDATED_LABEL } from "@/lib/site";

const linkClass = "nav-link inline-flex rounded-sm py-1";

const LINKS = [
  { href: EMAIL_HREF, label: "Email" },
  { href: LINKEDIN_URL, label: "LinkedIn" },
  { href: GITHUB_URL, label: "GitHub" },
] as const;

/**
 * Site footer: one muted block under a 1px rule. Name and place, then "Updated Month YYYY" (the last commit,
 * SITE_UPDATED_LABEL) on the left; text-only links on the right (no icons). On mobile the links wrap into two
 * columns under the name. Email, LinkedIn and GitHub open in the same tab; the résumé opens in a new one.
 */
export function SiteFooter() {
  return (
    <footer data-print="hide" className="site-container mt-section">
      <div className="flex rule-t flex-col gap-6 py-12 type-small text-muted-foreground md:flex-row md:items-start md:justify-between">
        <div>
          <p>
            <span className="font-serif type-h3 text-foreground">{SITE_NAME}</span>, {LOCATION}
          </p>
          <p className="mt-1 type-caption">{SITE_UPDATED_LABEL}</p>
        </div>
        <nav aria-label="Footer">
          <ul className="grid grid-cols-2 gap-x-6 gap-y-1 md:flex md:flex-wrap md:gap-x-6">
            {LINKS.map((l) => (
              <li key={l.label}>
                <a href={l.href} className={linkClass}>
                  {l.label}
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
