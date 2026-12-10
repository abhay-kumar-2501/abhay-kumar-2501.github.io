import { GridRows } from "@visx/grid";
import { Line, LinePath } from "@visx/shape";
import { scaleLinear } from "@visx/scale";

import { validationRows } from "@/lib/sentiment";
import { cn } from "@/lib/utils";

import { LedgerPencil, type PencilRow } from "./ledger-pencil";

/**
 * The Home hero's paper: the band under the name and the ledger is a sheet from an accountant's columnar pad with
 * a market line pencilled on it and a pencil note naming it. A server component: the sheet, the line and the note
 * are in the first paint, nothing measured, nothing moves. The one client piece is `LedgerPencil`
 * (./ledger-pencil.tsx), laid on the line's box: on hover, a touch drag or keyboard focus it pencils in the month
 * and what $1 had grown to; at rest it draws nothing.
 *
 * - A fixed band, not the rest of the first screen: 280px from 640px, 336px from 1024px (the pencilled line plus
 *   two body rows, which fade out). The hero reads as one composed block and "Make the call" starts near the fold.
 * - The sheet starts with a header band two body lines tall (where column heads would be written), closed by the
 *   head rule: a 2px `--border` rule, the heaviest line on the sheet. Body rows every 28px in `--grid`, the
 *   faintest ink. Rows and head rule fade in from the open left side (the description column has no outer rule)
 *   and end on the last money column's rule.
 * - A wide description column, then three money columns of equal width across the right part of the sheet. Each
 *   is bounded by double `--border` hairlines and has a narrow cents column behind a single, fainter `--grid` rule.
 *   From 1024px the columns are half the ledger's width and lined up with it: the last two stand under the ledger,
 *   so its left and right edges run on down the sheet, and the first stands to its left. Below that the three
 *   columns take the right 48% of the sheet. The verticals rise into the header band and fade out before they
 *   reach the ledger.
 * - Every rule is drawn with visx in SVG (`GridRows` for the body rows, `Line` for the head rule and the
 *   verticals), like every other line on the site. The columns' positions come from the site grid, so each
 *   vertical is a thin SVG placed by CSS; the lines are long and clipped by their SVG's box, so nothing is
 *   measured. CSS only masks (the fades).
 * - The pencilled line is the S&P 500 (buy and hold, growth of $1) over the study's validation span, March 2019
 *   to December 2023, up to where the holdout in "Make the call" begins. Its low and high sit exactly on body
 *   rules. Graphite: `--muted-foreground` at low opacity, a thin round-ended stroke, no axes. Only the market; the
 *   strategy is never drawn here. A pencil note in the description column names it ("S&P 500, 2019 to 2023",
 *   `type-caption text-subtle`), written on the body rule nearest to where the line starts, the way an
 *   accountant pencils a description beside an entry. It sits outside the sheet's mask, so it keeps its contrast.
 * - Below 640px the hero does not render the paper (`hidden sm:block` in hero.tsx). Three money columns about 55px
 *   wide in a short strip read as a fragment of a grid, not a sheet, and a market line there would sit just above
 *   the Make the call chart (also the S&P 500) and read as a chart that failed to load. The ledger's double rule
 *   ends the hero instead, and the ledger alone carries the accounting cue on a phone.
 * - In dark the same ink reads stronger on near-black, so the sheet is masked to about 60% (`light-dark()` in the
 *   mask stops; `color-scheme` flips with `<html data-theme>`).
 *
 * Every colour is a token, so the paper flips with the theme. Everything stays inside the container (the SVGs
 * clip to their boxes), so it never causes horizontal scroll. Hidden in print.
 */

const PITCH = 28;
/** Header band: two body lines. The head rule's centre sits on this y. */
const HEAD = PITCH * 2;
/** The pencilled line's box starts on the second body rule. */
const LINE_TOP = HEAD + PITCH * 2 - 0.5;
/** The line's height: 4 rows from 640px, 6 from 1024px (the SVG's h-[112px] lg:h-[168px]). The band adds two rows under it. */
const LINE_H = { sm: PITCH * 4, lg: PITCH * 6 } as const;
/** Body rules drawn: enough for the tallest band (they are clipped to the band). */
const BODY_RULES = Array.from({ length: Math.ceil((LINE_TOP + LINE_H.lg + PITCH * 2 - HEAD) / PITCH) }, (_, i) => i + 1);
/** Longer than any band is wide or tall; each SVG clips its lines to its own box. */
const FAR = 4000;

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

/**
 * The pencil note's baseline: the body rule nearest to where the line starts (above or below it) that the line
 * never comes within 5px of over the note's width (the first `share` of the band: about 150px of text on a 640px
 * or 1024px+ sheet). The note's box runs from 11px above its baseline to 3px under it.
 */
function noteRule(height: number, share: number) {
  const pts = LINE_PATH.rows
    .filter((r) => LINE_PATH.x(r) <= share * 1000)
    .map((r) => LINE_TOP + (LINE_PATH.y(r) / 100) * height);
  const start = pts[0];
  let best = Infinity;
  for (let k = 1; k <= BODY_RULES.length; k++) {
    const rule = HEAD + k * PITCH - 0.5;
    const clear = pts.every((y) => y < rule - 11 - 5 || y > rule + 3 + 5);
    if (clear && Math.abs(rule - start) < Math.abs(best - start)) best = rule;
  }
  return best;
}
const NOTE = { sm: noteRule(LINE_H.sm, 0.3), lg: noteRule(LINE_H.lg, 0.18) };

/** The same rows for the client overlay, as [year, growth of $1] pairs (about 4KB). */
const PENCIL_ROWS: readonly PencilRow[] = LINE_PATH.rows.map((r) => [r.year, r.buyHold] as const);

/** Mask alpha per theme: full in light, lower in dark. */
const ink = (light: number, dark: number) => `light-dark(rgb(0 0 0 / ${light}), rgb(0 0 0 / ${dark}))`;

/** A vertical rule at the left edge of its positioned parent: single (1px) or double (two 1px lines, 1px apart). */
function VRule({ double = false, stroke, className }: { double?: boolean; stroke: string; className?: string }) {
  return (
    <svg className={cn("absolute inset-y-0 h-full", double ? "w-[3px]" : "w-px", className)}>
      {(double ? [0.5, 2.5] : [0.5]).map((x) => (
        <Line key={x} from={{ x, y: 0 }} to={{ x, y: FAR }} stroke={stroke} strokeWidth={1} shapeRendering="crispEdges" />
      ))}
    </svg>
  );
}

export function LedgerPaper({ className }: { className?: string }) {
  const rows = scaleLinear<number>({ domain: [0, 1], range: [HEAD - 0.5, HEAD + PITCH - 0.5] });
  return (
    <div
      data-print="hide"
      className={cn("pointer-events-none relative h-[280px] lg:h-[336px]", className)}
      style={{ ["--note-sm" as string]: `${NOTE.sm}px`, ["--note-lg" as string]: `${NOTE.lg}px` }}
    >
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          // The sheet holds until two rows from the bottom, then fades out; in dark the whole sheet is fainter.
          maskImage: `linear-gradient(in oklch to bottom, ${ink(1, 0.6)}, ${ink(1, 0.6)} calc(100% - ${PITCH * 2}px), transparent)`,
        }}
      >
        {/* Head rule and body rows, full bleed. Open on the left (the description column has no outer rule), so
            they fade in there; on the right they end on the last money column's rule. */}
        <svg
          className="absolute inset-0 size-full"
          style={{ maskImage: "linear-gradient(to right, transparent, #000 min(12rem, 30%))" }}
        >
          <GridRows
            scale={rows}
            tickValues={BODY_RULES}
            width={FAR}
            stroke="var(--grid)"
            strokeWidth={1}
            shapeRendering="crispEdges"
          />
          <Line
            from={{ x: 0, y: HEAD }}
            to={{ x: FAR, y: HEAD }}
            stroke="var(--border)"
            strokeWidth={2}
            shapeRendering="crispEdges"
          />
        </svg>

        {/* The money columns. They rise into the header band, fading in from nothing just under the ledger. */}
        <div
          className="site-grid absolute inset-0"
          style={{ maskImage: `linear-gradient(to bottom, transparent, #000 ${HEAD}px)` }}
        >
          {/* Same spans as the ledger from 1024px; full width below that. */}
          <div className="relative col-span-full lg:col-span-5 lg:col-start-8 xl:col-span-4 xl:col-start-9">
            <div className="absolute inset-y-0 right-0 left-[52%] flex lg:-left-1/2">
              {[0, 1, 2].map((i) => (
                <span key={i} className="relative flex-1">
                  <VRule double stroke="var(--border)" className="left-0" />
                  {/* The cents rule: 32px (48px from 1024px, where the columns are twice as wide) in from the column's right edge. */}
                  <VRule stroke="var(--grid)" className="right-8 lg:right-12" />
                </span>
              ))}
              <VRule double stroke="var(--border)" className="right-0" />
            </div>
          </div>
        </div>

        {/* The pencilled line: its low and high on body rules, starting on the second body rule. */}
        <svg
          viewBox="0 0 1000 100"
          preserveAspectRatio="none"
          className="absolute left-0 h-[112px] w-full overflow-visible lg:h-[168px]"
          style={{ top: LINE_TOP }}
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

      {/* The pencil note, its baseline on a body rule (the box's bottom sits 3px under the baseline). */}
      <p aria-hidden className="absolute left-0 top-(--note-sm) -translate-y-[calc(100%-3px)] type-caption leading-none text-subtle lg:top-(--note-lg)">
        S&amp;P 500, 2019 to 2023
      </p>

      {/* The one interactive layer: a pencil read-out on the line's own box (client; draws nothing at rest). */}
      <LedgerPencil
        rows={PENCIL_ROWS}
        label="S&P 500, growth of $1, 2019 to 2023"
        className="absolute left-0 h-[112px] w-full lg:h-[168px]"
        style={{ top: LINE_TOP }}
      />
    </div>
  );
}
