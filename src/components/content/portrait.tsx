import Image from "next/image";

import { PORTRAIT } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * The owner's photo, 4:5, no radius, no shadow, no tilt, `bg-sunken` while it loads. While PORTRAIT.src in
 * @/lib/site is null it renders nothing in production (and leaves no gap), so a page can place it
 * unconditionally; in development it renders a `bg-sunken` 4:5 box reading "Photo" so the composition can be
 * reviewed. Give spacing through `className` on the portrait itself, not on a wrapper. `quiet` marks it as a
 * text quiet zone for the Home waterfall. Home places it at 240x300 on desktop, 112px and 96px beside the name.
 * `<Portrait width={240} preload quiet className="mb-8" />`
 */
export function Portrait({
  width = 160,
  preload = false,
  quiet = false,
  className,
}: {
  /** Rendered width in px; the height follows from 4:5. */
  width?: number;
  /** Above the fold (Home): preload the image. */
  preload?: boolean;
  /** Mark as a waterfall quiet zone (`data-quiet`). */
  quiet?: boolean;
  className?: string;
}) {
  const quietAttr = quiet ? { "data-quiet": "" } : {};
  if (!PORTRAIT.src) {
    if (process.env.NODE_ENV !== "development") return null;
    return (
      <div
        {...quietAttr}
        className={cn("relative block aspect-[4/5] max-w-full bg-sunken", className)}
        style={{ width }}
      >
        <span className="absolute inset-0 flex items-center justify-center type-caption text-muted-foreground">
          Photo
        </span>
      </div>
    );
  }
  const height = Math.round((width * 5) / 4);
  return (
    <Image
      {...quietAttr}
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
