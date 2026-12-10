"use client";

import { useCallback, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { useResizeObserver } from "usehooks-ts";

import { cn } from "@/lib/utils";

/**
 * The text labels along the timeline axis. The server decides where each label belongs (as a percentage of the plot
 * width); this component measures the real boxes after layout and hides any label that would touch a more important
 * one, so labels never overprint at any width (design-v2 5d). Order of importance: "Now", year ticks, the first
 * label, then the quarter ticks. Hidden labels keep their space (visibility), so they can be measured again after a
 * resize and come back when there is room.
 */

export type AxisLabel = {
  id: string;
  /** CSS left offset, e.g. "42.5%". */
  left: string;
  kind: "now" | "year" | "start" | "quarter";
  /** The label at all widths, or the narrow-screen form when `long` is given. */
  text: string;
  /** Wider form shown from the lg breakpoint (the first label: "Oct 2024" instead of "2024"). */
  long?: string;
};

const RANK = { now: 0, year: 1, start: 2, quarter: 3 } as const;
/** Space kept between neighbouring labels, in pixels. */
const GAP = 8;

export function AxisLabels({ labels, children }: { labels: readonly AxisLabel[]; children?: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());

  const measure = useCallback(() => {
    const el = root.current;
    if (!el) return;
    const boxes = Array.from(el.querySelectorAll<HTMLElement>("[data-axis-label]"))
      .map((node) => ({
        id: node.dataset.axisLabel ?? "",
        rank: RANK[(node.dataset.kind as keyof typeof RANK) ?? "quarter"],
        rect: node.getBoundingClientRect(),
      }))
      .filter((b) => b.rect.width > 0)
      .sort((a, b) => a.rank - b.rank);
    const kept: { left: number; right: number }[] = [];
    const next = new Set<string>();
    for (const b of boxes) {
      const clash = kept.some((k) => b.rect.left < k.right + GAP && b.rect.right + GAP > k.left);
      if (clash) next.add(b.id);
      else kept.push({ left: b.rect.left, right: b.rect.right });
    }
    setHidden((prev) => (prev.size === next.size && [...next].every((id) => prev.has(id)) ? prev : next));
  }, []);

  // Measure after layout and once the fonts are in; again whenever the row's width changes (the labels' own
  // widths only change with it, at the breakpoints).
  useLayoutEffect(() => {
    measure();
    void document.fonts?.ready.then(measure);
  }, [labels, measure]);
  useResizeObserver({
    ref: root as RefObject<HTMLDivElement>, // usehooks-ts types predate React 19's nullable refs
    onResize: measure,
  });

  return (
    <div ref={root} className="relative h-7">
      {children}
      {labels.map((l) => (
        <span
          key={l.id}
          data-axis-label={l.id}
          data-kind={l.kind}
          className={cn(
            "absolute top-0 tabular type-caption whitespace-nowrap",
            l.kind === "now" ? "-translate-x-full pr-1 text-muted-foreground" : "pl-1 text-subtle",
            l.kind === "quarter" && "hidden md:block",
            hidden.has(l.id) && "invisible",
          )}
          style={{ left: l.left }}
        >
          {l.long ? (
            <>
              <span className="lg:hidden">{l.text}</span>
              <span className="hidden lg:inline">{l.long}</span>
            </>
          ) : (
            l.text
          )}
        </span>
      ))}
    </div>
  );
}
