import { GridRows } from "@visx/grid";
import { Line, LinePath } from "@visx/shape";
import { scaleLinear } from "@visx/scale";
import { extent } from "@visx/vendor/d3-array";

import raw from "@/data/sentiment.json";
import { formatDate, validationRows } from "@/lib/sentiment";
import { cn } from "@/lib/utils";

import { LedgerPencil, type PencilRow } from "./ledger-pencil";

/**
 * The Home hero's paper: the band under the name and the ledger is a sheet from an accountant's columnar pad with
 * a market line pencilled on it, a pencil note naming it and three pencilled figures. A server component: the
 * sheet, the line and the note are in the first paint, nothing measured, nothing moves. The one client piece is
 * `LedgerPencil` (./ledger-pencil.tsx), laid on the line's box: it adds the pencilled figures (the 2020 low, the
 * 2022 low and the end, computed from the rows; in the server HTML too), one hint line, and the reading: hover or
 * tap a month, drag to measure a stretch, or use the keyboard.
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
 *   rules. Graphite: `--muted-foreground` at 0.6 opacity, a 1.5px round-ended stroke, no axes, still well under
 *   the hero's text in weight. Only the market; the strategy is never drawn here.
 * - The first body row is the entry's description line: the pencil note on the left ("S&P 500, 2019 to 2023",
 *   `type-caption text-subtle`) and, on the right, the end figure, as an accountant writes a description and its
 *   amount on one line. The hint sits on the next rule, the line box's top, where the line never reaches on the
 *   left. Notes sit outside the sheet's mask, so they keep their contrast.
 * - Phones (below 640px) get a compact strip, not the sheet: the note row, a 3-row line box (84px), no header
 *   band, no money columns (three columns about 55px wide read as a fragment of a grid), the end figure only and
 *   "Tap to read it"; measuring is left to wider screens so it never fights the page's scroll. With the end
 *   labelled, the strip reads as the run-up to Make the call's holdout chart rather than as a chart that failed
 *   to load.
 * - In dark the same ink reads stronger on near-black, so the sheet is masked to about 60% (`light-dark()` in the
 *   mask stops; `color-scheme` flips with `<html data-theme>`).
 *
 * Every colour is a token, so the paper flips with the theme. Everything stays inside the container (the SVGs
 * clip to their boxes), so it never causes horizontal scroll. Hidden in print.
 */

const PITCH = 28;
/** Header band: two body lines. The head rule's centre sits on this y. */
const HEAD = PITCH * 2;
/** From 640px the pencilled line's box starts on the second body rule (111.5px); on a phone, on the second rule of the strip (55.5px). */
const LINE_TOP = HEAD + PITCH * 2 - 0.5;
/** The line's height: 3 rows on a phone, 4 from 640px, 6 from 1024px (h-[84px] sm:h-[112px] lg:h-[168px]). */
const LINE_H = { lg: PITCH * 6 } as const;
/** Body rules drawn: enough for the tallest band (they are clipped to the band). */
const BODY_RULES = Array.from({ length: Math.ceil((LINE_TOP + LINE_H.lg + PITCH * 2 - HEAD) / PITCH) }, (_, i) => i + 1);
/** The phone strip's rules: every 28px from the first (27.5px). */
const STRIP_RULES = [0, 1, 2, 3, 4, 5];
/** Longer than any band is wide or tall; each SVG clips its lines to its own box. */
const FAR = 4000;

/** The pencilled series as an SVG path in a 1000 x 100 box (stretched to the band; the stroke does not scale). */
const LINE_PATH = (() => {
  const rows = [...validationRows];
  const x = scaleLinear<number>({ domain: [rows[0].year, rows[rows.length - 1].year], range: [0, 1000] });
  const y = scaleLinear<number>({ domain: extent(rows, (r) => r.buyHold) as [number, number], range: [100, 0] });
  // Round to 0.1 of the box: under 1px at any width the band reaches, and a short path in the HTML.
  const round = (v: number) => Math.round(v * 10) / 10;
  return { rows, x: (r: (typeof rows)[number]) => round(x(r.year)), y: (r: (typeof rows)[number]) => round(y(r.buyHold)) };
})();

/** The same rows for the client layer, as [year, growth of $1] pairs (about 4KB). */
const PENCIL_ROWS: readonly PencilRow[] = LINE_PATH.rows.map((r) => [r.year, r.buyHold] as const);

/** The month the growth of $1 starts from: the study's first day ("Mar 2019"), from the data file. */
const SINCE = formatDate(new Date(`${raw.validation.period.split(" to ")[0]}T00:00:00Z`), "month");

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
  const strip = scaleLinear<number>({ domain: [0, 1], range: [PITCH - 0.5, PITCH * 2 - 0.5] });
  const box = "absolute left-0 top-[55.5px] h-[84px] w-full sm:top-[111.5px] sm:h-[112px] lg:h-[168px]";
  return (
    <div data-print="hide" className={cn("pointer-events-none relative h-[168px] sm:h-[280px] lg:h-[336px]", className)}>
      <div
        aria-hidden
        className="absolute inset-0 [--fade:28px] sm:[--fade:56px]"
        style={{
          // The sheet holds until the last row or two, then fades out; in dark the whole sheet is fainter.
          maskImage: `linear-gradient(in oklch to bottom, ${ink(1, 0.6)}, ${ink(1, 0.6)} calc(100% - var(--fade)), transparent)`,
        }}
      >
        {/* Head rule and body rows, full bleed. Open on the left (the description column has no outer rule), so
            they fade in there; on the right they end on the last money column's rule. */}
        <svg
          className="absolute inset-0 hidden size-full sm:block"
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
        {/* The phone strip: body rows only, fading in from the left. */}
        <svg
          className="absolute inset-0 size-full sm:hidden"
          style={{ maskImage: "linear-gradient(to right, transparent, #000 30%)" }}
        >
          <GridRows
            scale={strip}
            tickValues={STRIP_RULES}
            width={FAR}
            stroke="var(--grid)"
            strokeWidth={1}
            shapeRendering="crispEdges"
          />
        </svg>

        {/* The money columns (from 640px). They rise into the header band, fading in from nothing just under the ledger. */}
        <div
          className="site-grid absolute inset-0 hidden sm:grid"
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

        {/* The pencilled line: its low and high on body rules. */}
        <svg viewBox="0 0 1000 100" preserveAspectRatio="none" className={cn(box, "overflow-visible")}>
          <LinePath
            data={LINE_PATH.rows}
            x={LINE_PATH.x}
            y={LINE_PATH.y}
            stroke="var(--muted-foreground)"
            strokeOpacity={0.6}
            strokeWidth={1.5}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            fill="none"
          />
        </svg>
      </div>

      {/* The pencil note, its baseline on the first body rule (the box's bottom sits 3px under the baseline). */}
      <p
        aria-hidden
        className="absolute left-0 top-[27.5px] -translate-y-[calc(100%-3px)] type-caption leading-none text-subtle sm:top-[83.5px]"
      >
        S&amp;P 500, 2019 to 2023
      </p>

      {/* The pencilled figures, the hint and the reading, on the line's own box (client; figures in the server HTML). */}
      <LedgerPencil rows={PENCIL_ROWS} label="S&P 500, growth of $1, 2019 to 2023" since={SINCE} className={box} />
    </div>
  );
}
