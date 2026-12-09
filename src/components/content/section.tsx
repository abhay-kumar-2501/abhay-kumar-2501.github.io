import { useId, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * A page section: 96px above (64px mobile), h2 (28ch), then 24px to the content. Sections are separated by
 * space only, never by rules. `sub` is rare: use it only for a fact the heading cannot carry
 * ("Available on request."), never for a tagline that restates the heading.
 * `<Section title="Selected work" id="work">...</Section>`
 */
export function Section({
  title,
  sub,
  id,
  children,
  className,
}: {
  title: ReactNode;
  /** Optional factual note under the heading. Not a tagline. */
  sub?: ReactNode;
  /** Anchor id for the section (links like /experience#education). */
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
