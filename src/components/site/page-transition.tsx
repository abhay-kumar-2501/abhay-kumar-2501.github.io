"use client";

import { ViewTransition, useSyncExternalStore, type ReactNode } from "react";

function subscribe(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}
const getVisible = () => document.visibilityState === "visible";
const getServerVisible = () => true;

/**
 * Page changes cross-fade <main> (globals.css, "MOTION": 120ms out, 160ms in after 40ms). When the document is
 * hidden (background tab, a collapsed embedded view) the boundary's class becomes "none", so React starts no
 * View Transition: a hidden document cannot run one, and React would otherwise wait on a frame that never comes
 * and delay the route commit.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const visible = useSyncExternalStore(subscribe, getVisible, getServerVisible);
  return <ViewTransition default={visible ? "page-fade" : "none"}>{children}</ViewTransition>;
}
