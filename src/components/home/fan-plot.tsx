"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * The explorer's plot box: the canvas inside a wrapper whose top and bottom 28px fade out (one CSS mask), then the
 * server-rendered reference lines and marks (`chrome`) over it. `--strip` (inherited) is the density bar's width.
 */
export function FanPlot({
  stageRef,
  canvasRef,
  chrome,
  className,
  children,
  ...rest
}: {
  stageRef: React.RefObject<HTMLDivElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  chrome: ReactNode;
  className?: string;
  children?: ReactNode;
} & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div ref={stageRef} className={cn("group/fan relative", className)} {...rest}>
      <div className="absolute inset-0 [mask-image:linear-gradient(to_bottom,transparent,#000_28px,#000_calc(100%-28px),transparent)]">
        <canvas
          ref={canvasRef}
          aria-hidden
          data-print="hide"
          className="absolute inset-0 size-full opacity-0 group-data-[ready]/fan:opacity-100"
        />
      </div>
      {chrome}
      {children}
    </div>
  );
}
