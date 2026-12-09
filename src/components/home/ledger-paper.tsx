import { LinePath } from "@visx/shape";
import { scaleLinear } from "@visx/scale";

import { validationRows } from "@/lib/sentiment";
import { cn } from "@/lib/utils";

/**
 * The Home hero's paper: the band under the name and the ledger is a sheet of accountant's columnar paper with a
 * market line pencilled on it. A server component: no client JavaScript, nothing measured, nothing moves, so it is
 * in the first paint. It is the hero's flex-1 bottom band, so the text above stands on clean paper (the name,
 * the sentence and the ledger read as the sheet's heading) and the sheet fills whatever the first screen has left.
 *
 * - Body rows every 28px (one body line) in `--grid`, the faintest ink. The first row is the head rule, a step
 *   heavier: two `--border` hairlines 2px apart, a faint echo of the ledger's closing rule. Rows and head rule run
 *   to both sides of the window and fade out there.
 * - Columns, from the head rule down, in the hero's grid: the ledger's left edge, its label/value split and its
 *   right edge continue down the sheet, and the value side is ruled into three money columns, each with its
 *   boundary (`--border`) and a fainter cents rule (`--grid`). From 1024px, where the ledger has a column of its
 *   own, a narrow date column stands at the text's left edge. Everything fades out toward the bottom.
 * - The pencilled line is the S&P 500 (buy and hold, growth of $1) over the study's validation span, March 2019
 *   to December 2023, up to where the holdout in "Make the call" begins. Its low and high sit exactly on body
 *   rules. Graphite: `--muted-foreground` at low opacity, one thin stroke, no axes or labels. Only the market;
 *   the strategy is never drawn here.
 *
 * Every colour is a token, so the paper flips with `<html data-theme>`. Fades are mask-image gradients in OKLCH.
 * The full-bleed layer stops 16px inside each window edge (where the fade is already transparent), so it never
 * causes horizontal scroll, whatever the scrollbar. Hidden in print.
 */

const PITCH = 28;

/** The pencilled series as an SVG path in a 1000 x 100 box (stretched to the band; the stroke does not scale). */
const LINE_PATH = (() => {
  const rows = [...validationRows];
  const values = rows.map((r) => r.buyHold);
  const x = scaleLinear<number>({ domain: [rows[0].year, rows[rows.length - 1].year], range: [0, 1000] });
  const y = scaleLinear<number>({ domain: [Math.min(...values), Math.max(...values)], range: [100, 0] });
  // Round to 0.1 of the box: under 1px at any width the band reaches, and a short path in the HTML.
  const round = (v: number) => Math.round(v * 10) / 10;
  return { rows, x: (r: (typeof rows)[number]) => round(x(r.year)), y: (r: (typeof rows)[number]) => round(y(r.buyHold)) };
})();

const rule = (color: string, y: number) => `linear-gradient(${color}, ${color}) 0 ${y - 1}px / 100% 1px no-repeat`;

export function LedgerPaper({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      data-print="hide"
      className={cn("pointer-events-none relative", className)}
      style={{
        // The whole sheet fades out toward the bottom of the band.
        maskImage: "linear-gradient(in oklch to bottom, #000, #000 55%, transparent)",
      }}
    >
      {/* Rows and the head rule, full bleed. */}
      <div
        className="absolute inset-y-0 left-[calc(50%-50dvw+16px)] w-[calc(100dvw-32px)]"
        style={{
          background: [
            rule("var(--border)", PITCH),
            rule("var(--border)", PITCH - 3),
            `linear-gradient(to bottom, transparent ${PITCH - 1}px, var(--grid) ${PITCH - 1}px) 0 0 / 100% ${PITCH}px repeat-y`,
          ].join(", "),
          maskImage: "linear-gradient(in oklch to right, transparent, #000 16%, #000 84%, transparent)",
        }}
      />

      {/* Columns, in the hero's grid, from the head rule down. */}
      <div className="site-grid absolute inset-x-0 bottom-0" style={{ top: PITCH - 1 }}>
        {/* The date column, from 1024px (columns 1 to 7 hold the text). */}
        <div className="relative hidden lg:col-span-7 lg:block">
          <span className="absolute inset-y-0 left-0 border-l border-border" />
          <span className="absolute inset-y-0 left-12 border-l border-grid" />
        </div>
        {/* The ledger's columns: same spans and widths as the ledger above. */}
        <div className="relative col-span-full max-w-measure border-x border-border lg:col-span-5 lg:col-start-8 lg:max-w-none xl:col-span-4 xl:col-start-9">
          <div className="absolute inset-y-0 right-0 left-[7rem] flex max-[22.5rem]:left-[6.5rem] sm:left-[8rem]">
            {[0, 1, 2].map((i) => (
              <span key={i} className="relative flex-1 border-l border-border">
                <span className="absolute inset-y-0 right-[30%] border-l border-grid" />
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* The pencilled line, its low and high on body rules: 3 rows tall on a phone, 4 from 640px, 6 from 1024px. */}
      <svg
        viewBox="0 0 1000 100"
        preserveAspectRatio="none"
        className="absolute left-0 top-[calc(56px-0.5px)] h-[84px] w-full max-w-measure overflow-visible lg:max-w-none sm:h-[112px] lg:top-[calc(84px-0.5px)] lg:h-[168px]"
      >
        <LinePath
          data={LINE_PATH.rows}
          x={LINE_PATH.x}
          y={LINE_PATH.y}
          stroke="var(--muted-foreground)"
          strokeOpacity={0.34}
          strokeWidth={1}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          fill="none"
        />
      </svg>
    </div>
  );
}
