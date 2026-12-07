import { cn } from "@/lib/utils";
import type { Round } from "./call-content";

/**
 * Rounds 2–4 of "Make the call": a number line on the same scale as the slider under it (the slider's thumb
 * centre runs from 9px to width − 9px, so this line is inset by 9px each side and the two agree exactly).
 * The visitor's call is an ochre mark. The reveal uses the hero's four beats: the call stays, a line in ink
 * draws from the call to the answer (1200ms), the gap between them shades in ochre at 12% (300ms), then the
 * answer's label appears (200ms). Ported from the slider rounds of assets/js/call.js (cm-actual, cm-diff, cm-gm).
 */
export function CallScale({
  Q,
  value,
  revealed,
  phase,
  instant,
  ghost,
}: {
  Q: Round;
  value: number;
  revealed: boolean;
  phase: number;
  instant: boolean;
  ghost: number | null;
}) {
  const f = (v: number) => (v - Q.min) / (Q.max - Q.min);
  const at = (v: number) => `${(f(v) * 100).toFixed(3)}%`;
  const target = Q.band ? Math.min(Math.max(value, Q.band[0]), Q.band[1]) : (Q.actual as number);
  const lo = Math.min(value, target);
  const hi = Math.max(value, target);
  const leftToRight = target >= value;
  const anim = !instant;
  const ease = "cubic-bezier(0.25, 0.1, 0.25, 1)";

  return (
    <div aria-hidden="true" className="relative h-24 select-none">
      <div className="absolute inset-x-[9px] inset-y-0">
        {/* gap between the call and the answer */}
        {revealed && hi - lo > 0.005 && (
          <span
            className="absolute top-3 bottom-8 bg-series-3/12"
            style={{
              left: at(lo),
              width: `${((f(hi) - f(lo)) * 100).toFixed(3)}%`,
              opacity: phase >= 3 ? 1 : 0,
              transition: anim ? "opacity 300ms ease-out" : "none",
            }}
          />
        )}

        {/* the answer: a band (Tie-Out) or a single mark */}
        {revealed && (
          <span
            className="absolute top-3 bottom-8"
            style={{
              left: at(Q.band ? Q.band[0] : target),
              width: Q.band ? `${((f(Q.band[1]) - f(Q.band[0])) * 100).toFixed(3)}%` : 0,
              opacity: phase >= 3 ? 1 : 0,
              transition: anim ? "opacity 200ms ease-out" : "none",
            }}
          >
            {Q.band ? (
              <span className="absolute inset-0 border-x-2 border-series-1 bg-series-1/10" />
            ) : (
              <span className="absolute inset-y-0 -left-px w-0.5 bg-series-1" />
            )}
            <span
              className={cn(
                "absolute -top-0.5 -translate-y-full type-caption font-semibold whitespace-nowrap tabular",
                Q.band ? "left-1/2 -translate-x-1/2" : "-translate-x-1/2",
                Q.negative ? "text-data-negative" : "text-foreground",
              )}
              style={{ opacity: phase >= 4 ? 1 : 0, transition: anim ? "opacity 200ms ease-out" : "none" }}
            >
              {Q.actualLabel}
            </span>
          </span>
        )}

        {/* the truth line: draws from the call to the answer */}
        {revealed && hi - lo > 0.005 && (
          <span
            className="absolute top-[37px] h-0.5 bg-series-1"
            style={{
              left: at(lo),
              width: `${((f(hi) - f(lo)) * 100).toFixed(3)}%`,
              transformOrigin: leftToRight ? "left" : "right",
              transform: `scaleX(${phase >= 2 ? 1 : 0})`,
              transition: anim && phase >= 2 ? `transform 1200ms ${ease}` : "none",
            }}
          />
        )}

        {ghost != null && (
          <span
            className="absolute top-3 bottom-8 border-l-[1.5px] border-dashed border-series-3"
            style={{ left: at(ghost) }}
          >
            <span className="absolute bottom-full left-1 type-caption whitespace-nowrap text-series-3">Last time</span>
          </span>
        )}

        {/* the visitor's call */}
        <span className="absolute top-3 bottom-8 -ml-[1.25px] w-[2.5px] rounded-full bg-series-3" style={{ left: at(value) }} />

        {/* axis */}
        <span className="absolute inset-x-0 bottom-8 h-px bg-strong" />
        {Q.scale.map((s) => (
          <span key={s.v} className="absolute bottom-0 h-8" style={{ left: at(s.v) }}>
            <span className="absolute top-0 h-1 w-px bg-strong" />
            <span
              className={cn(
                "absolute top-2.5 type-caption whitespace-nowrap text-subtle tabular",
                s.v === Q.min ? "left-0" : s.v === Q.max ? "right-0" : "-translate-x-1/2",
              )}
            >
              {s.label}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
