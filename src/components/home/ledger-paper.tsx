import { LinePath } from "@visx/shape";
import { scaleLinear } from "@visx/scale";

import { validationRows } from "@/lib/sentiment";
import { cn } from "@/lib/utils";

/**
 * The Home hero's paper: the band under the name and the ledger is a sheet from an accountant's columnar pad with
 * a market line pencilled on it. A server component: no client JavaScript, nothing measured, nothing moves, so it
 * is in the first paint. It is the hero's flex-1 bottom band and fills whatever the first screen has left.
 *
 * - The sheet starts with a header band two body lines tall (where column heads would be written), closed by the
 *   head rule: a 2px `--border` rule, the heaviest line on the sheet. It sits 56px under the ledger's double rule,
 *   clearly apart from it. Body rows every 28px in `--grid`, the faintest ink. Rows and head rule fade in from
 *   the open left side (the description column has no outer rule) and end on the last money column's rule.
 * - A wide description column, then three money columns of equal width across the right part of the sheet. Each
 *   is bounded by double `--border` hairlines and has a narrow cents column behind a single, fainter `--grid` rule. From 1024px the
 *   columns are half the ledger's width and lined up with it: the last two stand under the ledger, so its left
 *   and right edges run on down the sheet, and the first stands to its left. Below that the three columns take the
 *   right 48% of the sheet. The verticals rise into the header band and fade out before they reach the ledger.
 * - The pencilled line is the S&P 500 (buy and hold, growth of $1) over the study's validation span, March 2019
 *   to December 2023, up to where the holdout in "Make the call" begins. Its low and high sit exactly on body
 *   rules. Graphite: `--muted-foreground` at low opacity, a thin round-ended stroke, no axes or labels. Only the
 *   market; the strategy is never drawn here.
 * - Below 640px the hero does not render the paper (`hidden sm:block` in hero.tsx). Three money columns about 55px
 *   wide in a short strip read as a fragment of a grid, not a sheet, and a market line there would sit just above
 *   the Make the call chart (also the S&P 500) and read as a chart that failed to load. The ledger's double rule
 *   ends the hero instead, and the ledger alone carries the accounting cue on a phone.
 * - In dark the same ink reads stronger on near-black, so the whole sheet is masked to about 60% and fades out
 *   earlier (`light-dark()` in the mask stops; `color-scheme` flips with `<html data-theme>`).
 *
 * Every colour is a token, so the paper flips with the theme. Everything stays inside the container (the sheet's
 * mask clips to its box), so it never causes horizontal scroll. Hidden in print.
 */

const PITCH = 28;
/** Header band: two body lines. The head rule's centre sits on this y. */
const HEAD = PITCH * 2;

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

/** Mask alpha per theme: full in light, lower in dark. */
const ink = (light: number, dark: number) => `light-dark(rgb(0 0 0 / ${light}), rgb(0 0 0 / ${dark}))`;

export function LedgerPaper({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      data-print="hide"
      className={cn("pointer-events-none relative", className)}
      style={{
        // The sheet fades out toward the bottom of the band; in dark it is fainter and fades out sooner.
        maskImage: `linear-gradient(in oklch to bottom, ${ink(1, 0.6)}, ${ink(1, 0.6)} 40%, ${ink(0.6, 0.2)} 70%, transparent)`,
      }}
    >
      {/* Head rule and body rows, full bleed, from the header band down. */}
      <div
        className="absolute inset-x-0 bottom-0"
        style={{
          top: HEAD - 1,
          background: [
            "linear-gradient(var(--border), var(--border)) 0 0 / 100% 2px no-repeat",
            `linear-gradient(to bottom, transparent ${PITCH - 1}px, var(--grid) ${PITCH - 1}px) 0 1px / 100% ${PITCH}px repeat-y`,
          ].join(", "),
          // Open on the left (the description column has no outer rule), so the rules fade in there; on the
          // right they end on the last money column's rule.
          maskImage: "linear-gradient(to right, transparent, #000 min(12rem, 30%))",
        }}
      />

      {/* The money columns. They rise into the header band, fading in from nothing just under the ledger. */}
      <div
        className="site-grid absolute inset-0"
        style={{ maskImage: `linear-gradient(to bottom, transparent, #000 ${HEAD}px)` }}
      >
        {/* Same spans as the ledger from 1024px; full width below that. */}
        <div className="relative col-span-full lg:col-span-5 lg:col-start-8 xl:col-span-4 xl:col-start-9">
          <div className="absolute inset-y-0 right-0 left-[52%] flex border-r-3 border-double border-border lg:-left-1/2">
            {[0, 1, 2].map((i) => (
              <span key={i} className="relative flex-1 border-l-3 border-double border-border">
                <span className="absolute inset-y-0 right-7 border-l border-grid lg:right-10" />
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* The pencilled line: its low and high on body rules, starting on the second body rule; 4 rows tall from
          640px, 6 from 1024px. */}
      <svg
        viewBox="0 0 1000 100"
        preserveAspectRatio="none"
        className="absolute left-0 h-[112px] w-full overflow-visible lg:h-[168px]"
        style={{ top: HEAD + PITCH * 2 - 0.5 }}
      >
        <LinePath
          data={LINE_PATH.rows}
          x={LINE_PATH.x}
          y={LINE_PATH.y}
          stroke="var(--muted-foreground)"
          strokeOpacity={0.42}
          strokeWidth={1.25}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          fill="none"
        />
      </svg>
    </div>
  );
}
