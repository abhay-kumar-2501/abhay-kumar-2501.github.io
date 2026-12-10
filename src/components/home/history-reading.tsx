"use client";

import { useState, type PointerEvent, type ReactNode } from "react";
import { scaleLog } from "@visx/scale";
import { clamp } from "es-toolkit";

import { MONTHS } from "@/lib/format";
import { cn } from "@/lib/utils";

import { Y_DOMAIN } from "./fan-geometry";

const yPercent = scaleLog<number>({ domain: Y_DOMAIN, range: [100, 0], clamp: true });
const HALO = "[-webkit-text-stroke:6px_var(--background)] [paint-order:stroke_fill]";

/**
 * The hero's history panel as a reading, like the fan beside it: with a mouse or pen (never touch, so the page still
 * scrolls; the full tool is the explorer in "How the fan works"), the month under the pointer gets a 6px ink dot on
 * the line and one line at the top left: what that month's money became by the latest month ("$0.11 in Mar
 * 2009 became $1 by Sep 2026."). It clears on leave. `values` are the rebased months, oldest first; `start` is the
 * first month's year and month (0 to 11).
 */
export function HistoryReading({
  values,
  start,
  latest,
  children,
}: {
  values: readonly number[];
  start: { year: number; month0: number };
  latest: string;
  children: ReactNode;
}) {
  const [i, setI] = useState<number | null>(null);
  const last = values.length - 1;
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    const box = e.currentTarget.getBoundingClientRect();
    setI(clamp(Math.round(((e.clientX - box.left) / Math.max(1, box.width)) * last), 0, last));
  };
  const clear = () => setI(null);
  const m = i === null ? 0 : start.month0 + i;
  const month = `${MONTHS[m % 12]} ${start.year + Math.floor(m / 12)}`;
  const v = i === null ? 1 : values[i];
  return (
    <div className="relative h-full" onPointerMove={onMove} onPointerLeave={clear} onPointerCancel={clear}>
      {children}
      {i !== null && (
        <>
          <span
            aria-hidden
            className="pointer-events-none absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground"
            style={{ left: `${(i / last) * 100}%`, top: `${yPercent(v)}%` }}
          />
          <p aria-hidden className={cn("pointer-events-none absolute top-0 left-0 type-caption text-muted-foreground tabular", HALO)}>
            {i === last ? `${month}: $1, where every run starts.` : `$${v.toFixed(2)} in ${month} became $1 by ${latest}.`}
          </p>
        </>
      )}
    </div>
  );
}
