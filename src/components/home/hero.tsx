import { DownloadSimple } from "@phosphor-icons/react/dist/ssr";

import { ExternalLink, TextLink } from "@/components/content/links";
import { Button } from "@/components/ui/button";
import { EMAIL_HREF, LINKEDIN_URL, RESUME_BUTTON_LABEL, RESUME_PATH } from "@/lib/site";
import { CallAnswer } from "./call-answers";
import { MakeTheCall } from "./make-the-call";

/**
 * Home hero (design audit P1-2, direction 4): the name, one sentence, one action row (the résumé button and three
 * text links), two plain fact lines on the left (columns 1–5); "Make the call" on the right (columns 6–12).
 * Below 1024px they stack, the person first.
 */
export function Hero() {
  return (
    <div className="site-grid gap-y-16 pt-page-top">
      <header className="col-span-full lg:col-span-5">
        <h1 className="type-display">Abhay Kumar</h1>
        <p className="mt-6 max-w-lede type-lede">
          I study finance and economics. When I can’t answer a question, I build something to test it, and I ask
          people who know more.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 type-small">
          <Button asChild>
            <a href={RESUME_PATH} download>
              <DownloadSimple aria-hidden />
              {RESUME_BUTTON_LABEL}
            </a>
          </Button>
          <TextLink href="/work">See the work</TextLink>
          <a href={EMAIL_HREF} className="link rounded-[2px]">
            Email
          </a>
          <ExternalLink href={LINKEDIN_URL}>LinkedIn</ExternalLink>
        </div>

        <p className="mt-6 max-w-lede type-small text-muted-foreground">
          Open to internships in finance, consulting and research.
        </p>
        <p className="mt-1 max-w-lede type-small text-muted-foreground">
          Double major in finance and economics, Penn State, class of 2028. GPA 3.99 of 4.00.
        </p>
      </header>

      <div className="col-span-full min-w-0 lg:col-span-7 lg:col-start-6">
        <MakeTheCall />
        <noscript>
          <div className="mt-4">
            <CallAnswer />
          </div>
        </noscript>
      </div>
    </div>
  );
}
