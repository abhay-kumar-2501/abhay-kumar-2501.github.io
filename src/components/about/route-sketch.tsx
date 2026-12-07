import { cn } from "@/lib/utils";

/**
 * The old flight-plan tile at rest (about.html .tile--fly), as a static drawing (plan §8: Tone down).
 * Decorative: the facts are in the text beside it, so it is aria-hidden. Ink and rule colours only, since green
 * is reserved for things that respond.
 */
export function RouteSketch({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 320 140"
      aria-hidden="true"
      focusable="false"
      className={cn("block h-auto w-full max-w-[240px] min-w-[240px] text-foreground", className)}
    >
      <path d="M10 118 H310" fill="none" className="stroke-strong" strokeWidth={1} strokeDasharray="2 4" />
      <path d="M34 112 C 100 10, 230 10, 290 96" fill="none" stroke="currentColor" strokeWidth={1.5} />
      <circle cx={34} cy={112} r={3.5} fill="currentColor" />
      <circle cx={290} cy={96} r={3.5} fill="none" className="stroke-subtle" strokeWidth={1.5} />
      <text x={34} y={136} textAnchor="middle" className="fill-muted-foreground" style={{ fontSize: 18 }}>
        KUNV
      </text>
      <text x={290} y={136} textAnchor="middle" className="fill-muted-foreground" style={{ fontSize: 18 }}>
        ?
      </text>
    </svg>
  );
}
