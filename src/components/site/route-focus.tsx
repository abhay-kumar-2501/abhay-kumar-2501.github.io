"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useEventListener } from "usehooks-ts";

import { focusTarget, hashId } from "@/components/site/hash-links";

/**
 * After a client-side route change, focus must never be left on <body> or on something of the old page.
 * - The URL names an element (`/work#tools`): scroll to and focus it, so the next Tab continues there. On Back or
 *   Forward the browser restores the scroll instead, so the element is focused (without scrolling) only if it is
 *   in view; otherwise focus goes to <main> without scrolling, never to something off-screen.
 * - Focus was lost, or is still on a footer link (off-screen at the bottom of the new page): focus <main> without
 *   scrolling, so the next Tab starts at the top of the new content.
 * - Focus is somewhere sensible (a header link, the menu pill): leave it.
 * Runs only when the pathname actually changes, never on the initial load (StrictMode runs effects twice in dev,
 * so this compares against the previous pathname rather than using a "first run" flag).
 */
export function RouteFocus() {
  const pathname = usePathname();
  const previous = useRef(pathname);
  // The URL a Back/Forward traversal went to; the route change it causes is not a new navigation.
  const traversedTo = useRef<string | null>(null);

  useEventListener("popstate", () => {
    traversedTo.current = window.location.href;
  });

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    const traversal = traversedTo.current === window.location.href;
    traversedTo.current = null;

    const id = hashId(window.location.hash);
    const target = id === null ? null : document.getElementById(id);
    if (target && traversal) {
      // Next restores the scroll after this commit; read the target's place a frame later.
      const frame = requestAnimationFrame(() => {
        const box = target.getBoundingClientRect();
        if (target.isConnected && box.bottom > 0 && box.top < window.innerHeight) focusTarget(target);
        else document.getElementById("main")?.focus({ preventScroll: true });
      });
      return () => cancelAnimationFrame(frame);
    }
    if (target) {
      // Next normally scrolls to the hash first; scrolling again is a no-op then, and covers the case where it
      // could not.
      target.scrollIntoView({ block: "start" });
      focusTarget(target);
      return;
    }
    const active = document.activeElement;
    if (!active || active === document.body || !active.isConnected || active.closest("footer") || active.closest("[inert]")) {
      // A focused header item that just became inert (the wordmark or Résumé link on Home) loses focus to <body>.
      document.getElementById("main")?.focus({ preventScroll: true });
    }
  }, [pathname]);

  return null;
}
