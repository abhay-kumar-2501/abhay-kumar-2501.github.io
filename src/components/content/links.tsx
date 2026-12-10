import type { ComponentProps } from "react";
import Link from "next/link";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";

import { cn } from "@/lib/utils";

type Tone = "prose" | "quiet";

const toneClass: Record<Tone, string> = {
  prose: "link",
  quiet: "nav-link",
};

/**
 * Internal link. `tone="prose"` (default): green, 1px underline at 40%, full and 2px on hover.
 * `tone="quiet"`: navigation style (muted, no underline, ink on hover). Internal links never get an icon.
 * `<TextLink href="/experience#edu-h">GPA 3.99 of 4.00</TextLink>`
 */
export function TextLink({
  tone = "prose",
  className,
  ...props
}: ComponentProps<typeof Link> & { tone?: Tone }) {
  const cls = cn(toneClass[tone], "rounded-[2px]", className);
  // Same-page "#" links are plain anchors: next/link would hand them to the router, which neither focuses the
  // target nor handles a hash that is already in the URL. HashLinks (site/hash-links.tsx) handles the click.
  if (typeof props.href === "string" && props.href.startsWith("#")) {
    const { href, children, ...rest } = props;
    const anchor = rest as ComponentProps<"a">;
    return (
      <a className={cls} href={href} {...anchor}>
        {children}
      </a>
    );
  }
  return <Link className={cls} {...props} />;
}

/**
 * External link: opens a new tab, gets the 14px ArrowUpRight mark and a visually hidden "(opens in a new tab)",
 * and rel="noopener noreferrer". Every off-site link except LinkedIn and GitHub, which lead with their logo and
 * carry no arrow (`ProfileLink` in site/contact.tsx).
 * `<ExternalLink href={tool.open}>Open site</ExternalLink>`
 */
export function ExternalLink({
  href,
  children,
  tone = "prose",
  className,
  ...props
}: Omit<ComponentProps<"a">, "target" | "rel"> & { href: string; tone?: Tone }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(toneClass[tone], "rounded-[2px]", className)}
      {...props}
    >
      {children}
      <ArrowUpRight aria-hidden className="ml-0.5 inline-block size-3.5 align-[-0.1em]" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
