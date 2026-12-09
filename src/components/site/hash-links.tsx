"use client";

import { useEffect, useRef, type MouseEvent as ReactMouseEvent } from "react";

/**
 * Same-page `#` links (the skip link, footnote markers and "Back to text", timeline labels, in-page TextLinks)
 * are plain anchors so they work without JS. With JS, a native fragment jump would create a history entry whose
 * state is null, and Next's popstate handler ignores those: Back from there to another route would change the URL
 * but leave the old page on screen. So unmodified clicks on such links are handled here: the URL is pushed with
 * the current entry's router state, then the target is scrolled to (its scroll-margin applies) and focused, so the
 * next Tab continues from it. Back/Forward between these entries are same-document traversals; the browser
 * restores the scroll. Links Next already handled (next/link calls preventDefault) are left alone.
 */
export function HashLinks() {
  useEffect(() => {
    // Bubble phase on window: React (and next/link) have already run their handlers on the root by then.
    window.addEventListener("click", onClick);
    return () => window.removeEventListener("click", onClick);
  }, []);
  return null;
}

/** Focus an in-page target without scrolling; elements that are not focusable get tabindex="-1" first (the global
 *  focus style shows no ring on those). */
export function focusTarget(el: HTMLElement) {
  if (el.tabIndex < 0 && !el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
  el.focus({ preventScroll: true });
}

/** Scroll to and focus the element an in-site `href` names (`/about#now`), but only when the current page is that
 *  href's page and the element exists; returns whether it did. */
export function revealHashTarget(href: string): boolean {
  const url = new URL(href, window.location.href);
  const strip = (p: string) => (p.length > 1 ? p.replace(/\/$/, "") : p);
  if (url.origin !== window.location.origin || strip(url.pathname) !== strip(window.location.pathname)) return false;
  if (!url.hash || url.hash === "#") return false;
  let el: HTMLElement | null = null;
  try {
    el = document.getElementById(decodeURIComponent(url.hash.slice(1)));
  } catch {
    return false;
  }
  if (!el) return false;
  el.scrollIntoView({ block: "start" });
  focusTarget(el);
  return true;
}

/**
 * For in-site `#` links inside a Radix overlay (the status panel, the Menu sheet). The overlay closes on click and,
 * after its exit fade, Radix returns focus to its trigger (`onCloseAutoFocus`) and releases the sheet's scroll lock.
 * Both undo the jump: Next's scroll to the hash is blocked by the lock, and the trigger takes focus back from the
 * target. So: `onLinkClick` marks the close as link-driven; `onCloseAutoFocus` (call it first in the overlay's own
 * handler) then cancels the focus return and, a frame later (lock gone), scrolls to and focuses the target if its
 * page is showing. If the route has not committed yet, RouteFocus does the same when it does. Returns true when it
 * handled the close.
 */
export function useOverlayHashLink() {
  const pending = useRef<string | null>(null);
  return {
    onLinkClick(e: ReactMouseEvent<HTMLAnchorElement>) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      pending.current = e.currentTarget.href;
    },
    onCloseAutoFocus(e: Event): boolean {
      const href = pending.current;
      pending.current = null;
      if (!href) return false;
      e.preventDefault();
      requestAnimationFrame(() => revealHashTarget(href));
      return true;
    },
  };
}

function onClick(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element | null)?.closest?.("a[href]");
  if (!(a instanceof HTMLAnchorElement)) return;
  if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return;

  const url = new URL(a.href, window.location.href);
  const here = window.location;
  if (url.origin !== here.origin || url.pathname !== here.pathname || url.search !== here.search) return;
  if (!url.hash || url.hash === "#") return;

  let id: string;
  try {
    id = decodeURIComponent(url.hash.slice(1));
  } catch {
    return;
  }
  const el = document.getElementById(id);
  if (!el) return;

  e.preventDefault();
  // The current entry's state (Next's router state) goes onto the new entry, so Back/Forward through it are
  // handled by the router. Passing it (rather than null) also skips Next's patched pushState, which would
  // re-render the route and run the page cross-fade for a jump within the page. A click on a link to the
  // fragment already in the URL replaces the entry, as the browser does.
  if (url.hash === here.hash) window.history.replaceState(window.history.state, "", url.hash);
  else window.history.pushState(window.history.state, "", url.hash);
  el.scrollIntoView({ block: "start" });
  focusTarget(el);
}
