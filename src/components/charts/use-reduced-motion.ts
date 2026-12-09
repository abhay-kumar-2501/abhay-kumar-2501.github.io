"use client";

import { useSyncExternalStore } from "react";

import { prefersReducedMotion, subscribeReducedMotion } from "./motion-gate";

/**
 * True when the visitor asks for reduced motion. Liveline reads the same media query internally, so the chart
 * clocks in this folder and Liveline agree. Reads the browser's own matchMedia, never a chart's MotionGate.
 * Server render and hydration assume motion is allowed; the real value follows on the client.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReducedMotion, prefersReducedMotion, () => false);
}
