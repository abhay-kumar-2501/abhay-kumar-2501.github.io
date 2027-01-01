"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { hashId } from "@/components/site/hash-links";

/** Sections that used to sit on Home, by their old id, and where they live now. */
const MOVED = new Map([
  ["fan", "/work#fan"],
  ["fan-title", "/work#fan-title"],
  ["contact", "/about#contact"],
  ["contact-title", "/about#contact-title"],
  ["case-studies", "/work#case-studies"],
  ["tools", "/work#tools"],
  ["guess", "/work#guess"],
]);

/**
 * Old links to Home's former sections (`/#fan`, `/#contact` and the like) land on the section's new page: on load,
 * and when the fragment changes while Home is open, a known id is replaced (no extra history entry) by its new
 * address. RouteFocus then scrolls to and focuses it. Renders nothing; without JavaScript the link stays on Home.
 */
export function MovedSections() {
  const router = useRouter();
  useEffect(() => {
    const go = () => {
      const id = hashId(window.location.hash);
      const to = id === null ? undefined : MOVED.get(id);
      if (to) router.replace(to);
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, [router]);
  return null;
}
