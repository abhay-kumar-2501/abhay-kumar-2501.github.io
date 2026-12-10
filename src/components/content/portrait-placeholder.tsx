"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

/**
 * Development only, while PORTRAIT.src is null: a `bg-sunken` 4:5 box reading "Photo", shown only with `?photo`
 * in the URL so the photo layout can be reviewed. Without `?photo` it renders nothing, exactly like production,
 * so what is reviewed by default is what ships. Read after mount so the server render and hydration agree.
 * Never in a production build: Portrait only renders it when NODE_ENV is "development" (so the build drops it), and
 * it checks again here.
 */
export function PortraitPlaceholder({
  width,
  className,
}: {
  width: number;
  className?: string;
}) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShow(new URLSearchParams(location.search).has("photo"));
  }, []);
  if (!show) return null;
  return (
    <div
      className={cn("relative block aspect-[4/5] max-w-full bg-sunken", className)}
      style={{ width }}
    >
      <span className="absolute inset-0 flex items-center justify-center type-caption text-muted-foreground">
        Photo
      </span>
    </div>
  );
}
