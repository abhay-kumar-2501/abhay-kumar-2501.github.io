import { useId, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * A page section (plan §5): 96px above (64px mobile), h2 (28ch), an optional one-sentence sub in muted, then
 * 24px to the content. Sections are separated by space only, never by rules.
 * `<Section title="Selected work" sub="Two questions, written up in full.">…</Section>`
 */
export function Section({
  title,
  sub,
  id,
  children,
  className,
}: {
  title: ReactNode;
  sub?: ReactNode;
  /** Anchor id for the section (links like /record#education). */
  id?: string;
  children?: ReactNode;
  className?: string;
}) {
  const autoId = useId();
  const headingId = id ? `${id}-title` : autoId;
  return (
    <section id={id} aria-labelledby={headingId} className={cn("mt-section", className)}>
      <h2 id={headingId} className="max-w-h2 type-h2">
        {title}
      </h2>
      {sub && <p className="mt-2 max-w-measure text-muted-foreground">{sub}</p>}
      {children && <div className="mt-6">{children}</div>}
    </section>
  );
}
