"use client";

import { ViewTransition, useEffect, useSyncExternalStore, type ReactNode } from "react";

function subscribe(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}
const getVisible = () => document.visibilityState === "visible";
const getServerVisible = () => true;

type ViewTransitionDocument = Document & { activeViewTransition?: { skipTransition: () => void } | null };

/** True while a View Transition (page fade or theme fade) is running. */
function transitionActive(): boolean {
  const doc = document as ViewTransitionDocument;
  if (doc.activeViewTransition) return true;
  try {
    return document.documentElement.matches(":active-view-transition");
  } catch {
    return false;
  }
}

/** The control a click on `el` would activate, if any. */
const ACTIVATABLE = "a[href], button, input, select, textarea, summary, label, [role='button'], [tabindex]";

/**
 * Clicks made while a View Transition runs must not be lost. Even with `::view-transition { pointer-events: none }`
 * Chrome skips captured participants when it hit-tests, so a press on <main> during a page fade lands on <body>,
 * and any press during the theme fade (the root is captured) lands on <html>: nothing happens and focus falls to
 * <body>. The page fade keeps the root out of the capture (globals.css, MOTION), so the header and footer stay
 * clickable. For a press that still misses (it lands on no control while a transition runs), this ends the
 * transition at pointerdown and, at click, re-sends the click to the element now under the pointer (inside the
 * element that was hit), focusing its control the way a real click would. Keyboard input is never affected.
 */
function useClickThroughTransitions() {
  useEffect(() => {
    let pending: { x: number; y: number; at: number; target: Element } | null = null;

    const onPointerDown = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0 || !(e.target instanceof Element) || !transitionActive()) return;
      if (e.target.closest(ACTIVATABLE)) return;
      pending = { x: e.clientX, y: e.clientY, at: e.timeStamp, target: e.target };
      (document as ViewTransitionDocument).activeViewTransition?.skipTransition();
    };

    const onClick = (e: MouseEvent) => {
      if (!pending || !e.isTrusted) return;
      const { x, y, at, target } = pending;
      pending = null;
      if (e.target !== target || Math.abs(e.clientX - x) > 8 || Math.abs(e.clientY - y) > 8 || e.timeStamp - at > 1000)
        return;
      const init: MouseEventInit = {
        bubbles: true,
        cancelable: true,
        composed: true,
        view: window,
        detail: e.detail,
        clientX: e.clientX,
        clientY: e.clientY,
        screenX: e.screenX,
        screenY: e.screenY,
        button: 0,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        shiftKey: e.shiftKey,
        altKey: e.altKey,
      };
      // The control the press missed: under the pointer, inside what was hit, never the hit element itself.
      const missed = () => {
        const hit = document.elementFromPoint(x, y);
        if (!hit || hit === target || !target.contains(hit)) return null;
        return hit.closest<HTMLElement>(ACTIVATABLE) ? hit : null;
      };
      const send = (hit: Element) => {
        const control = hit.closest<HTMLElement>(ACTIVATABLE);
        if (control && !control.matches("label")) control.focus({ preventScroll: true });
        hit.dispatchEvent(new MouseEvent("click", init));
      };
      if (!transitionActive()) {
        const hit = missed();
        if (!hit) return;
        e.stopPropagation();
        send(hit);
        return;
      }
      // No skipTransition in this browser: hold the click until the transition ends (at most 600ms).
      e.stopPropagation();
      const start = performance.now();
      const wait = () => {
        if (transitionActive() && performance.now() - start < 600) {
          requestAnimationFrame(wait);
          return;
        }
        const hit = missed();
        if (hit) send(hit);
      };
      requestAnimationFrame(wait);
    };

    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("click", onClick, true);
    };
  }, []);
}

/** The class for each transition type: links along the pill pass "nav-forward" or "nav-back" (navTransition in
 *  pill-motion.ts) and get the shared-axis move; every other navigation gets the plain cross-fade. */
const PAGE_CLASS = { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "page-fade" } as const;

/**
 * Page changes move <main> (globals.css, "MOTION"; timings in pill-motion.ts, PAGE_MOTION_VARS). Along the pill the
 * old page fades out over 140ms moving 12px against the direction of travel and the new one fades in over 260ms
 * from 12px on the travel side, after 60ms; any other link cross-fades (120ms out, 160ms in after 40ms). Back and
 * Forward run no transition (Next skips view transitions on history traversal). When the document is hidden
 * (background tab, a collapsed embedded view) the boundary's class becomes "none", so React starts no View
 * Transition: a hidden document cannot run one, and React would otherwise wait on a frame that never comes and
 * delay the route commit.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const visible = useSyncExternalStore(subscribe, getVisible, getServerVisible);
  useClickThroughTransitions();
  return <ViewTransition default={visible ? PAGE_CLASS : "none"}>{children}</ViewTransition>;
}
