"use client";

import { ArrowClockwise, FastForward } from "@phosphor-icons/react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { fanStore } from "./fan-store";
import { useFanState, useHydrated } from "./use-fan-view";

/** Hidden before hydration with JavaScript and motion; inline `visibility` shows it after. */
const BEFORE_HYDRATION = "motion-safe:[.js_&]:invisible";

/**
 * "Finish the simulation" while the run draws (Phosphor FastForward), "Simulate again" at rest (ArrowClockwise): a
 * ghost button, the one control of the run and its stop (WCAG 2.2.2). Hidden without JavaScript (it would do nothing).
 */
export function FanRunButton({ className }: { className?: string }) {
  const { phase } = useFanState();
  const hydrated = useHydrated();
  const skip = phase === "idle" || phase === "running";
  return (
    <Button
      variant="ghost"
      data-print="hide"
      className={cn("[html:not(.js)_&]:hidden", BEFORE_HYDRATION, className)}
      style={hydrated ? { visibility: "visible" } : undefined}
      onClick={() => (skip ? fanStore().skip() : fanStore().runAgain())}
    >
      {skip ? <FastForward weight="bold" aria-hidden /> : <ArrowClockwise weight="bold" aria-hidden />}
      {skip ? "Finish the simulation" : "Simulate again"}
    </Button>
  );
}
