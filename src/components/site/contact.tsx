import { GithubLogo, LinkedinLogo } from "@phosphor-icons/react/dist/ssr";

import { CopyEmailButton } from "@/components/site/copy-email";
import { ResumeLink } from "@/components/site/resume";
import { EMAIL, EMAIL_HREF, GITHUB_URL, LINKEDIN_URL } from "@/lib/site";

/** LinkedIn and GitHub: each leads with its monochrome Phosphor logo, the only brand marks on the site. */
export const PROFILES = [
  { href: LINKEDIN_URL, label: "LinkedIn", Icon: LinkedinLogo },
  { href: GITHUB_URL, label: "GitHub", Icon: GithubLogo },
] as const;

/**
 * A LinkedIn or GitHub link (hero, footer, ContactLinks): the logo before the word (16px, currentColor, aria-hidden,
 * 6px gap), no arrow, a new tab said in hidden text. The prose link style unless `className` replaces it.
 */
export function ProfileLink({
  profile: { href, label, Icon },
  className = "link gap-1.5 rounded-[2px]",
}: {
  profile: (typeof PROFILES)[number];
  className?: string;
}) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      <Icon aria-hidden className="size-4 shrink-0" />
      {label}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/**
 * The contact block that closes Home and About's Contact section: the address as a large green link with Copy email
 * beside it, then LinkedIn and GitHub (ProfileLink) and Résumé (PDF). The sentence above it belongs to the page, so
 * each page keeps its own words and at most one invitation.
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
        {PROFILES.map((p) => (
          <ProfileLink key={p.label} profile={p} />
        ))}
        <ResumeLink />
      </p>
    </>
  );
}
