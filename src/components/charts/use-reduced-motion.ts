"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

/**
 * True when the visitor asks for reduced motion. This is the same media query Liveline reads internally (its
 * `noMotion` flag snaps every interpolation), so the chart clocks in this folder and Liveline always agree.
 * Server render and hydration assume motion is allowed; the real value follows on the client.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}
