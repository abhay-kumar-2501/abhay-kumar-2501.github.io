import { useId, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Case-study chapter: rail (columns 1–3: h2 + one-line sub) and body (columns 5–12), with the
 * holdout line — one 1px border-strong vertical rule in the gap before column 5 — between them from 1024px up.
 * Below 1024px the rail stacks above the body with 24px between.
 *
 * Body children are capped at the prose measure (≈ columns 5–11); wrap a figure in <ChapterWide> to let it
 * run to column 12. For a figure that must span all 12 columns, end the chapter, place the figure, then
 * continue with a title-less <ChapterLayout> (empty rail, the line resumes, 48px above instead of 96px).
 *
 * `<ChapterLayout title="The question" sub="Why sentiment might matter."><Prose>…</Prose></ChapterLayout>`
 */
export function ChapterLayout({
  title,
  sub,
  id,
  children,
  className,
}: {
  title?: ReactNode;
  sub?: ReactNode;
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  const autoId = useId();
  const headingId = id ? `${id}-title` : autoId;
  const Comp = title ? "section" : "div";
  return (
    <Comp
      id={id}
      aria-labelledby={title ? headingId : undefined}
      className={cn(
        "grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-x-6 lg:gap-y-0",
        title ? "mt-section" : "mt-12",
        className
      )}
    >
      {(title || sub) && (
        <div className="lg:col-span-3">
          {title && (
            <h2 id={headingId} className="type-h2">
              {title}
            </h2>
          )}
          {/* Rare: only a fact the heading cannot carry, never a tagline. */}
          {sub && <p className="mt-2 text-muted-foreground">{sub}</p>}
        </div>
      )}
      <div className="relative min-w-0 lg:col-span-8 lg:col-start-5 lg:before:absolute lg:before:inset-y-0 lg:before:-left-3 lg:before:w-px lg:before:bg-strong [&>*:not([data-wide])]:max-w-measure">
        {children}
      </div>
    </Comp>
  );
}

/** Inside <ChapterLayout>: lets a figure run past the prose measure to column 12. */
export function ChapterWide({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div data-wide="" className={cn("my-12", className)}>
      {children}
    </div>
  );
}
