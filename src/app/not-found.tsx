import type { Metadata } from "next";

import { PageHeader } from "@/components/content/page-header";
import { TextLink } from "@/components/content/links";
import { ResumeLink } from "@/components/site/resume";
import { pageTitle } from "@/lib/metadata";
import { PAGES } from "@/lib/site";

// Next adds the noindex tag to the not-found page itself, so none is set here.
export const metadata: Metadata = {
  title: { absolute: pageTitle("Page not found") },
};

export default function NotFound() {
  return (
    <>
      <PageHeader title="Page not found" lede="The address may be old or mistyped." />

      <nav aria-label="Where to go" className="mt-8">
        <ul className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <li>
            <TextLink href="/">Go to the home page</TextLink>
          </li>
          <li>
            <TextLink href={PAGES.work.href}>See my work</TextLink>
          </li>
          <li>
            <ResumeLink />
          </li>
        </ul>
      </nav>
    </>
  );
}
