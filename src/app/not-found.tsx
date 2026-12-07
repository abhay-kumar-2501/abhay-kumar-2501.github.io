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
        title="This page fell off the chart."
        lede={
          <>
            Page not found. The link may be old, or the address mistyped. If a link on this site sent you here,
            that’s my mistake;{" "}
            <a className="link rounded-[2px]" href={`${EMAIL_HREF}?subject=A%20broken%20link%20on%20your%20site`}>
              tell me
            </a>{" "}
            and I’ll fix it. Everything else is where it should be.
          </>
        }
      />

      {/* The old drawing, still: the line runs along, then drops off after a dashed split. Shape ported from 404.html. */}
      <svg
        viewBox="0 0 1000 160"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="my-12 h-24 w-full max-w-measure fill-none sm:h-32"
      >
        <path
          d="M0 60 L120 52 L220 58 L320 40 L420 46 L520 30 L600 36"
          className="stroke-series-1"
          strokeWidth={2}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M600 36 L640 150"
          className="stroke-data-negative"
          strokeWidth={2}
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <nav aria-label="Where you could be instead">
        <p className="type-small text-muted-foreground">Where you could be instead</p>
        <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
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
