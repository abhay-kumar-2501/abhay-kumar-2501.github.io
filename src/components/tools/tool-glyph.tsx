import { useId, type ReactNode } from "react";
import type { ToolId } from "@/lib/tools";

/**
 * Static line-art glyph for each of the six tools, at the resting state of the old Home page's "Built to find out"
 * sketches (assets/js/home.js, GLYPHS, lines 626-730). No animation or interaction. Drawn in currentColor, with at
 * most one accent element (the brand green) per glyph. All six share the original viewBox 0 0 120 34.
 */

const VIEWBOX_W = 120;
const VIEWBOX_H = 34;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const f2 = (n: number) => n.toFixed(2);

// 9.2 user units = 13px at the default 48px height (plan: nothing below 13px).
const LABEL = { fontFamily: "inherit", fontSize: 9.2, fontWeight: 500 } as const;

/* meridian (home.js 629-647), resting at t = 0.58: the pin has dropped on the nearest town. */
const MERIDIAN_PX = 5 + 0.58 * 107;
const MERIDIAN_DOTS = (() => {
  const dots: { x: number; y: number; r: number; hot: boolean }[] = [];
  for (let c = 0; c < 14; c++)
    for (let r = 0; r < 3; r++) {
      const x = 5 + c * 8.2;
      const y = 12 + r * 8 + (c % 2) * 2.4 - (c % 5 === 0 ? 2 : 0);
      const dd = Math.abs(x - MERIDIAN_PX) + Math.abs(y - 20) * 0.5;
      const s = Math.exp(-(dd * dd) / 160);
      dots.push({ x, y, r: 1.1 + s * 1.9, hot: s > 0.55 });
    }
  return dots;
})();
const MERIDIAN_PIN = (() => {
  let best = MERIDIAN_DOTS[0];
  let bd = Infinity;
  for (const d of MERIDIAN_DOTS) {
    const dd = Math.abs(d.x - MERIDIAN_PX) + Math.abs(d.y - 20) * 0.5;
    if (dd < bd) {
      bd = dd;
      best = d;
    }
  }
  return { x: best.x, y: best.y - 2.4 };
})();

/* veritas (home.js 649-668), resting at t = 0.82: said vs shown, with the gap measured. */
const VERITAS = (() => {
  const N = 30;
  const W = (i: number) => 28 - 18 * (i / N);
  const Nn = (i: number) => W(i) + 13 * smooth(0.3, 1, i / N) + Math.sin(i * 1.3) * 0.6;
  const X = (i: number) => 4 + (112 * i) / N;
  const line = (fn: (i: number) => number) =>
    Array.from({ length: N + 1 }, (_, i) => `${i ? "L" : "M"}${f2(X(i))} ${f2(fn(i))}`).join(" ");
  const t = 0.82;
  const x = 4 + t * 112;
  return { said: line(W), shown: line(Nn), x, yw: W(t * N), yn: Nn(t * N) };
})();

/* lookthrough (home.js 683-695), resting full: 100 cents, the first 16 are the AI builders. */
const CENTS = Array.from({ length: 100 }, (_, i) => ({
  x: 4 + Math.floor(i / 5) * 4.6,
  y: 9 + (i % 5) * 4.6,
  ai: i < 16,
}));

function FlightGlyph() {
  const id = useId();
  const clip = `ak-glyph-ai-${id.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <>
      <clipPath id={clip}>
        <circle cx={17} cy={17} r={12.5} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect className="fill-primary" fillOpacity={0.2} x={-10} y={-30} width={54} height={47} stroke="none" />
        <rect fill="currentColor" fillOpacity={0.24} x={-10} y={17} width={54} height={47} stroke="none" />
        <line x1={-10} x2={44} y1={17} y2={17} />
      </g>
      <circle cx={17} cy={17} r={12.5} strokeOpacity={0.55} strokeWidth={0.8} />
      <path d="M8 17h6l3 3 3-3h6" strokeWidth={1.3} />
      <text x={36} y={20} fill="currentColor" stroke="none" style={LABEL}>
        wings level
      </text>
    </>
  );
}

function glyphBody(toolId: ToolId): ReactNode {
  switch (toolId) {
    case "meridian":
      return (
        <>
          {MERIDIAN_DOTS.map((d, i) => (
            <circle
              key={i}
              cx={d.x}
              cy={d.y}
              r={+d.r.toFixed(2)}
              fill="currentColor"
              fillOpacity={d.hot ? 1 : 0.45}
              stroke="none"
            />
          ))}
          <path
            className="fill-primary"
            stroke="none"
            transform={`translate(${MERIDIAN_PIN.x.toFixed(1)} ${MERIDIAN_PIN.y.toFixed(1)})`}
            d="M0 0c-2.4-3.2-3.4-4.6-3.4-6.2a3.4 3.4 0 0 1 6.8 0c0 1.6-1 3-3.4 6.2z"
          />
        </>
      );
    case "veritas":
      return (
        <>
          <path d={VERITAS.said} strokeOpacity={0.5} strokeDasharray="2 2.5" />
          <path d={VERITAS.shown} />
          <g className="stroke-primary fill-primary">
            <line x1={VERITAS.x} x2={VERITAS.x} y1={VERITAS.yw} y2={VERITAS.yn} strokeWidth={1.1} />
            <circle cx={VERITAS.x} cy={VERITAS.yw} r={1.6} stroke="none" />
            <circle cx={VERITAS.x} cy={VERITAS.yn} r={1.6} stroke="none" />
          </g>
          <text
            x={VERITAS.x - 3}
            y={8}
            textAnchor="end"
            fill="currentColor"
            stroke="none"
            style={LABEL}
          >
            don’t line up
          </text>
        </>
      );
    case "tie-out":
      return (
        <>
          <rect x={4} y={14} width={112} height={9} rx={1.5} strokeOpacity={0.4} strokeWidth={0.8} />
          <rect x={4} y={14} width={45.5} height={9} rx={1.5} fill="currentColor" fillOpacity={0.7} stroke="none" />
          <rect x={25} y={12} width={24.5} height={13} rx={1} strokeDasharray="2 1.5" />
          <text x={4} y={8} fill="currentColor" stroke="none" style={LABEL}>
            holds up: $6–13M
          </text>
        </>
      );
    case "lookthrough":
      return (
        <>
          {CENTS.map((c, i) =>
            c.ai ? (
              <rect
                key={i}
                className="fill-primary"
                x={c.x}
                y={c.y}
                width={3.4}
                height={3.4}
                rx={0.6}
                stroke="none"
              />
            ) : (
              <rect
                key={i}
                x={c.x}
                y={c.y}
                width={3.4}
                height={3.4}
                rx={0.6}
                fill="currentColor"
                fillOpacity={0.22}
                stroke="none"
              />
            ),
          )}
          <text x={98} y={21} fill="currentColor" stroke="none" style={LABEL}>
            16¢
          </text>
        </>
      );
    case "riverbank":
      return (
        <>
          {(
            [
              [4, "A"],
              [17, "K"],
            ] as const
          ).map(([x, v]) => (
            <g key={v}>
              <rect x={x} y={6} width={11} height={16} rx={1.6} strokeOpacity={0.7} strokeWidth={0.9} />
              <text
                x={x + 5.5}
                y={17}
                textAnchor="middle"
                fill="currentColor"
                stroke="none"
                style={LABEL}
              >
                {v}
              </text>
            </g>
          ))}
          <rect x={36} y={15} width={80} height={5} rx={2.5} strokeOpacity={0.4} strokeWidth={0.8} />
          <rect className="fill-primary" x={36} y={15} width={49.6} height={5} rx={2.5} stroke="none" />
          <text x={36} y={10} fill="currentColor" stroke="none" style={LABEL}>
            62% to win · raise
          </text>
        </>
      );
    case "flight-deck":
      return <FlightGlyph />;
  }
}

export function ToolGlyph({ toolId, className, height = 48 }: { toolId: ToolId; className?: string; height?: number }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 ${VIEWBOX_W} ${VIEWBOX_H}`}
      height={height}
      width={(height * VIEWBOX_W) / VIEWBOX_H}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ overflow: "visible" }}
    >
      {glyphBody(toolId)}
    </svg>
  );
}
