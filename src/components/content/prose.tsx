import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * A run of long-form text (plan §4): 66ch measure, 16px between blocks, prose link style on plain <a>
 * (TextLink/ExternalLink style themselves), disc/decimal lists with subtle markers, italic only for <em>.
 * `<Prose><p>Markets react to headlines…</p><p>…</p></Prose>`
 */
export function Prose({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("prose", className)} {...props} />;
}

/**
 * Comma-joined metadata line (plan §4 rule 5): small, muted, no middle dots, no tag pills.
 * `<MetaLine items={["Python", "Elastic Net", "holdout test"]} />`
 */
export function MetaLine({
  items,
  className,
  as: Comp = "p",
}: {
  items: readonly ReactNode[];
  className?: string;
  as?: "p" | "span" | "div";
}) {
  return (
    <Comp className={cn("type-small text-muted-foreground", className)}>
      {items.map((item, i) => (
        <span key={i}>
          {i > 0 && ", "}
          {item}
        </span>
      ))}
    </Comp>
  );
}

/**
 * The "What I took from it" pull line (plan §5 case header): body text with the one 3px green left border.
 * `<PullLine>The result I most want to be true is the one to check hardest.</PullLine>`
 */
export function PullLine({ className, children }: { className?: string; children: ReactNode }) {
  return <p className={cn("max-w-measure border-l-[3px] border-primary pl-4", className)}>{children}</p>;
}
