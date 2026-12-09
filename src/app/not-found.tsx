import type { Metadata } from "next";

import { PageHeader } from "@/components/content/page-header";
import { TextLink } from "@/components/content/links";
import { EMAIL_HREF } from "@/lib/site";
import { pageTitle } from "@/lib/metadata";

// Old 404.html had no description/OG/canonical, only the title and robots noindex.
export const metadata: Metadata = {
  title: { absolute: pageTitle("Page not found") },
  robots: { index: false },
};

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/work", label: "Work" },
  { href: "/record", label: "Record" },
  { href: "/about", label: "About" },
] as const;

export default function NotFound() {
  return (
    <>
      <PageHeader
        title="Page not found"
        lede={
          <>
            The link may be old or the address mistyped. If a link on this site sent you here,{" "}
            <a className="link rounded-[2px]" href={`${EMAIL_HREF}?subject=A%20broken%20link%20on%20your%20site`}>
              tell me
            </a>{" "}
            and I’ll fix it.
          </>
        }
      />

      <nav aria-label="Site pages" className="mt-8">
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          {LINKS.map((l) => (
            <li key={l.href}>
              <TextLink href={l.href}>{l.label}</TextLink>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
