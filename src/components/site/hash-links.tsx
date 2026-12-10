"use client";

import { useEffect } from "react";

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

function onClick(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element | null)?.closest?.("a[href]");
  if (!(a instanceof HTMLAnchorElement)) return;
  if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return;

  const url = new URL(a.href, window.location.href);
  const here = window.location;
  if (url.origin !== here.origin || url.pathname !== here.pathname || url.search !== here.search) return;
  const id = hashId(url.hash);
  if (id === null || !document.getElementById(id)) return;

  e.preventDefault();
  jumpTo(id);
}

/** The element id a URL fragment names ("#a%20b" -> "a b"), or null for no fragment or a malformed one. */
export function hashId(hash: string): string | null {
  if (!hash || hash === "#") return null;
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return null;
  }
}

/**
 * Jump to an element on this page as a same-page `#` link does: push `#id` (or replace, when it is already the
 * fragment), scroll the target to the top (its scroll-margin applies) and focus it. Also used by the "Go to a
 * section" lists in the header (page-sections.tsx). Returns false when no element has that id.
 */
export function jumpTo(id: string): boolean {
  const el = document.getElementById(id);
  if (!el) return false;
  const hash = `#${encodeURIComponent(id)}`;
  // The current entry's state (Next's router state) goes onto the new entry, so Back/Forward through it are
  // handled by the router. Passing it (rather than null) also skips Next's patched pushState, which would
  // re-render the route and run the page cross-fade for a jump within the page. A jump to the fragment already in
  // the URL replaces the entry, as the browser does.
  if (hash === window.location.hash) window.history.replaceState(window.history.state, "", hash);
  else window.history.pushState(window.history.state, "", hash);
  el.scrollIntoView({ block: "start" });
  focusTarget(el);
  return true;
}
