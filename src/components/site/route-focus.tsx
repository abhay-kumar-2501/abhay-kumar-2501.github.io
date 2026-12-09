"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

import { focusTarget } from "@/components/site/hash-links";

function hashTarget(): HTMLElement | null {
  const hash = window.location.hash;
  if (!hash || hash === "#") return null;
  try {
    return document.getElementById(decodeURIComponent(hash.slice(1)));
  } catch {
    return null;
  }
}

/**
 * After a client-side route change, focus must never be left on <body> or on something of the old page.
 * - The URL names an element (`/work#tools`): scroll to and focus it, so the next Tab continues there.
 * - Focus was lost, or is still on a footer link (off-screen at the bottom of the new page): focus <main> without
 *   scrolling, so the next Tab starts at the top of the new content.
 * - Focus is somewhere sensible (a header link, the Menu button): leave it.
 * Runs only when the pathname actually changes, never on the initial load (StrictMode runs effects twice in dev,
 * so this compares against the previous pathname rather than using a "first run" flag).
 */
export function RouteFocus() {
  const pathname = usePathname();
  const previous = useRef(pathname);

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;

    const target = hashTarget();
    if (target) {
      // Next normally scrolls to the hash first; scrolling again is a no-op then, and covers the case where it
      // could not (a closing overlay's scroll lock; useOverlayHashLink repeats this once the lock is gone).
      target.scrollIntoView({ block: "start" });
      focusTarget(target);
      return;
    }
    const active = document.activeElement;
    if (!active || active === document.body || !active.isConnected || active.closest("footer")) {
      document.getElementById("main")?.focus({ preventScroll: true });
    }
  }, [pathname]);

  return null;
}
