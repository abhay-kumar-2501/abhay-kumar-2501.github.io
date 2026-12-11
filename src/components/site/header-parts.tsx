"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { navIndex } from "@/components/site/nav-pill";
import { fadeHeaderItem, navTransition } from "@/components/site/pill-motion";
import { ResumeLink } from "@/components/site/resume";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * A header item that Home hides: always in the DOM (so the header never shifts), on `/` at opacity 0, `inert` and
 * `aria-hidden`. A route change to or from Home fades it on the page change's timing (fadeHeaderItem in
 * pill-motion.ts: out 140ms, in 260ms after 60ms), from what is on screen if a fade is still running; instant under
 * reduced motion. The resting opacity is server-rendered, so a first load on Home shows nothing.
 */
function HiddenOnHome({ className, children }: { className?: string; children: ReactNode }) {
  const hidden = (usePathname() ?? "/") === "/";
  const ref = useRef<HTMLSpanElement>(null);
  const fade = useRef<Animation | null>(null);
  const was = useRef(hidden);

  useLayoutEffect(() => {
    if (was.current === hidden) return;
    was.current = hidden;
    if (ref.current) fade.current = fadeHeaderItem(ref.current, !hidden, fade.current);
  }, [hidden]);

  return (
    <span
      ref={ref}
      inert={hidden}
      aria-hidden={hidden || undefined}
      style={{ opacity: hidden ? 0 : 1 }}
      className={className}
    >
      {children}
    </span>
  );
}

/** The wordmark: the home link, hidden on Home itself. Following it is a step back along the pill. */
export function Wordmark() {
  const pathname = usePathname() ?? "/";
  return (
    <HiddenOnHome className="flex justify-self-start">
      <Link
        href="/"
        transitionTypes={navTransition(navIndex(pathname), 0)}
        className="-mx-1 rounded-sm px-1 whitespace-nowrap type-wordmark text-foreground"
      >
        {SITE_NAME}
      </Link>
    </HiddenOnHome>
  );
}

/** The header's "Résumé (PDF)" link, hidden on Home (the hero's résumé button is right there). */
export function HeaderResume({ className }: { className?: string }) {
  return (
    <HiddenOnHome className={cn("flex", className)}>
      <ResumeLink tone="nav" className="whitespace-nowrap type-small" />
    </HiddenOnHome>
  );
}
