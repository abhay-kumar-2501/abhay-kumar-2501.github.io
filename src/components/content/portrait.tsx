import Image from "next/image";

import { PORTRAIT } from "@/lib/site";
import { cn } from "@/lib/utils";

import { PortraitPlaceholder } from "./portrait-placeholder";

/**
 * The owner's photo, 4:5, no radius, no shadow, no tilt, `bg-sunken` while it loads. While PORTRAIT.src in
 * @/lib/site is null it renders nothing (and leaves no gap), so a page can place it unconditionally and the
 * layout around it must stand on its own; in development `?photo` shows a `bg-sunken` 4:5 box reading "Photo" so
 * the photo composition can still be reviewed. Give spacing through `className` on the portrait itself, not on a wrapper. Home places it at 240x300 on desktop, 112px and 96px beside the name.
 * `<Portrait width={240} preload className="mb-8" />`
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
  if (!PORTRAIT.src) {
    if (process.env.NODE_ENV !== "development") return null;
    return <PortraitPlaceholder width={width} className={className} />;
  }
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
