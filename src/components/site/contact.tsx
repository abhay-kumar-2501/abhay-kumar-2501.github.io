import { GithubLogo, LinkedinLogo } from "@phosphor-icons/react/dist/ssr";

import { CopyEmailButton } from "@/components/site/copy-email";
import { ResumeLink } from "@/components/site/resume";
import { EMAIL, EMAIL_HREF, GITHUB_URL, LINKEDIN_URL } from "@/lib/site";

const PROFILES = [
  { href: LINKEDIN_URL, label: "LinkedIn", Icon: LinkedinLogo },
  { href: GITHUB_URL, label: "GitHub", Icon: GithubLogo },
] as const;

/**
 * The contact block that closes Home and About's Contact section: the address as a large green link with Copy email
 * beside it, then LinkedIn and GitHub (their monochrome logo before the word with a 6px gap and no arrow, as in the hero and the footer; they open in a new tab, said in hidden text) and
 * Résumé (PDF). The sentence above it belongs to the page, so each page keeps its own words and at most one invitation.
 * `<ContactLinks />`
 */
export function ContactLinks() {
  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
        <a href={EMAIL_HREF} className="link min-w-0 rounded-[2px] type-h3 break-all">
          {EMAIL}
        </a>
        <CopyEmailButton />
      </div>
      <p className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-2 type-small [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center sm:gap-y-4 sm:[&>a]:min-h-0">
        {PROFILES.map(({ href, label, Icon }) => (
          <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="link gap-1.5 rounded-[2px]">
            <Icon aria-hidden className="size-4 shrink-0" />
            {label}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        ))}
        <ResumeLink />
      </p>
    </>
  );
}
