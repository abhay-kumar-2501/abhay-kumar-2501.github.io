import Link from "next/link";
import { EnvelopeSimple, GithubLogo, LinkedinLogo } from "@phosphor-icons/react/dist/ssr";

import { EMAIL_HREF, GITHUB_URL, LINKEDIN_URL, LOCATION, RESUME_LABEL, RESUME_PATH, SITE_NAME } from "@/lib/site";

const year = new Date().getFullYear();

const linkClass = "nav-link inline-flex items-center gap-1.5 rounded-sm py-1 [&_svg]:size-4 [&_svg]:shrink-0";

/**
 * Site footer (plan §5): one muted block under a 1px rule, 48px top padding. Name and place left, links right;
 * on mobile the links wrap into two columns under the name. Footer links open in the same tab, so no
 * new-tab marks; brand marks always sit next to their word.
 */
export function SiteFooter() {
  return (
    <footer data-print="hide" className="site-container mt-section">
      <div className="flex flex-col gap-6 border-t border-border pt-12 pb-12 type-small text-muted-foreground md:flex-row md:items-start md:justify-between">
        <p>
          {SITE_NAME}, {LOCATION}
          <br />© {year}
        </p>
        <nav aria-label="Footer">
          <ul className="grid grid-cols-2 gap-x-6 gap-y-1 md:flex md:flex-wrap md:gap-x-6">
            <li>
              <a href={EMAIL_HREF} className={linkClass}>
                <EnvelopeSimple aria-hidden />
                Email
              </a>
            </li>
            <li>
              <a href={LINKEDIN_URL} className={linkClass}>
                <LinkedinLogo aria-hidden />
                LinkedIn
              </a>
            </li>
            <li>
              <a href={GITHUB_URL} className={linkClass}>
                <GithubLogo aria-hidden />
                GitHub
              </a>
            </li>
            <li>
              <a href={RESUME_PATH} className={linkClass}>
                {RESUME_LABEL}
              </a>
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
