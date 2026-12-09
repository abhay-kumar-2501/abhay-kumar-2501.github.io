import Image from "next/image";

import { PORTRAIT } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * The owner's photo, 4:5, no radius, no shadow, `bg-sunken` while it loads. Renders nothing (and leaves no gap)
 * while PORTRAIT.src in @/lib/site is null, so a page can place it unconditionally; give spacing through
 * `className` on the portrait itself, not on a wrapper. Home places it above the ledger at 160x200.
 * `<Portrait className="mb-6" />`
 */
export function Portrait({
  width = 160,
  preload = false,
  className,
}: {
  /** Rendered width in px; the height follows from 4:5. */
  width?: number;
  /** Above the fold (Home): preload the image. */
  preload?: boolean;
  className?: string;
}) {
  if (!PORTRAIT.src) return null;
  const height = Math.round((width * 5) / 4);
  return (
    <Image
      src={PORTRAIT.src}
      alt={PORTRAIT.alt}
      width={width}
      height={height}
      preload={preload}
      sizes={`${width}px`}
      className={cn("block aspect-[4/5] h-auto max-w-full bg-sunken object-cover", className)}
      style={{ width }}
    />
  );
}
