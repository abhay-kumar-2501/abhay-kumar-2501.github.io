import Link from "next/link";

import { EMAIL_HREF, GITHUB_URL, LINKEDIN_URL, LOCATION, RESUME_LABEL, RESUME_PATH, SITE_NAME } from "@/lib/site";

const year = new Date().getFullYear();

const linkClass = "nav-link inline-flex rounded-sm py-1";

const LINKS = [
  { href: EMAIL_HREF, label: "Email" },
  { href: LINKEDIN_URL, label: "LinkedIn" },
  { href: GITHUB_URL, label: "GitHub" },
  { href: RESUME_PATH, label: RESUME_LABEL },
] as const;

/**
 * Site footer: one muted block under a 1px rule. Name and place left, text-only links right (no icons); on
 * mobile the links wrap into two columns under the name. Footer links open in the same tab.
 */
export function SiteFooter() {
  return (
    <footer data-print="hide" className="site-container mt-section">
      <div className="flex flex-col gap-6 border-t border-border py-12 type-small text-muted-foreground md:flex-row md:items-start md:justify-between">
        <p>
          {SITE_NAME}, {LOCATION}
          <br />© {year}
        </p>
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
