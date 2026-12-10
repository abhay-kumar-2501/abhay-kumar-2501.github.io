import { GithubLogo, LinkedinLogo } from "@phosphor-icons/react/dist/ssr";

import { ExternalLink } from "@/components/content/links";
import { CopyEmailButton } from "@/components/site/copy-email";
import { ResumeLink } from "@/components/site/resume";
import { EMAIL, EMAIL_HREF, GITHUB_URL, LINKEDIN_URL } from "@/lib/site";

/**
 * The contact block that closes Home and About's Contact section: the address as a large green link with Copy email
 * beside it, then LinkedIn and GitHub (their monochrome logo before the word, the arrow after, like the hero) and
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
        <ExternalLink href={LINKEDIN_URL}>
          <LinkedinLogo aria-hidden size={16} className="mr-1 shrink-0" />
          LinkedIn
        </ExternalLink>
        <ExternalLink href={GITHUB_URL}>
          <GithubLogo aria-hidden size={16} className="mr-1 shrink-0" />
          GitHub
        </ExternalLink>
        <ResumeLink />
      </p>
    </>
  );
}
