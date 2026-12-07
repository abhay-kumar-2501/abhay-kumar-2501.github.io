import type { ComponentProps, ReactNode } from "react";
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
 * `<TextLink href="/record#education">GPA 3.99 of 4.00</TextLink>`
 */
export function TextLink({
  tone = "prose",
  className,
  ...props
}: ComponentProps<typeof Link> & { tone?: Tone }) {
  return <Link className={cn(toneClass[tone], "rounded-[2px]", className)} {...props} />;
}

/**
 * External link: opens a new tab, gets the 14px ArrowUpRight mark and a visually hidden "(opens in a new tab)",
 * and rel="noopener noreferrer". Pass `icon` for a leading brand mark (LinkedinLogo / GithubLogo, 16px).
 * `<ExternalLink href={LINKEDIN_URL}>LinkedIn</ExternalLink>`
 */
export function ExternalLink({
  href,
  children,
  tone = "prose",
  icon,
  className,
  ...props
}: Omit<ComponentProps<"a">, "target" | "rel"> & { href: string; tone?: Tone; icon?: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(toneClass[tone], "rounded-[2px]", icon && "inline-flex items-center gap-1.5", className)}
      {...props}
    >
      {icon}
      {children}
      <ArrowUpRight aria-hidden className="ml-0.5 inline-block size-3.5 align-[-0.1em]" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
