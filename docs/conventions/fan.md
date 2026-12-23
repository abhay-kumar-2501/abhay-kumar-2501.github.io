# The fan

The Monte Carlo fan in Work's `#fan` section ("How the fan works", `FanSection` in `src/components/home/sections.tsx`, Work's last section before the Next row): its data, model, schedule, store, canvas layers, density field, density bar, explorer, motion, controls and what the build check pins.

It governs `src/lib/montecarlo.ts`, `src/data/sp-real-return.json`, `scripts/check-montecarlo.mjs` and the `src/components/home/fan-*.ts(x)` and `use-fan-view.ts` files.

## What it is
- A Monte Carlo of $1 in U.S. stocks over 20 years: a block bootstrap of real calendar years.
- It is one of the two exceptions that animate (the other is the Home knot, which is an object, not a chart): it draws itself once because there the drawing is the computing.

## Data
- Robert Shiller's monthly real total return index (`src/data/sp-real-return.json`): 1871 on, dividends reinvested, after inflation.
- It is a static snapshot ending Sep 2026 whose latest months are Shiller's estimates. Refresh it each term and re-pin `scripts/check-montecarlo.mjs`.

## The model (`src/lib/montecarlo.ts`)
- No path aliases and no React, so Node can import it.
- It draws one of the 155 Jan-to-Jan years at a time with seeded pure-rand (xoroshiro128+, `uniformInt`; `DEFAULT_SEED` 18710101 for the first run).
- It chains 20 of them (the same year can come up again) and keeps each year's 12 real monthly steps, so every block is an exact historical year.
- `historicalStretches` and `historicalGuides` give the 1,629 real 20-year stretches. The explorer's dashed median and dotted 25/75 and 5/95 lines are their empirical percentiles, always named as history.
- `next` returns a run with its blocks; `nextYears` returns yearly values only, from the same random numbers.

## Size and axis (since Dec 2026)
- Each simulation is 10,000 runs (`RUNS`) and draws the first 600 (`FAN_RUNS`).
- The y axis runs from $0.0625 to $32.
- In the explorer, history's middle half and middle 9 in 10 are faint ink washes under the dashed and dotted lines.

## The schedule ("the measured hand", `src/components/home/fan-schedule.ts`)
- Pure and importable from Node; it holds every time and easing.
- It says when each of the 10,000 runs launches and lands, in acts.
- First run on desktop, 17.8s: 0.5s ready; run 1 drawn alone over 4s; runs 2 to 10; the first 600 with overlapping pens; runs 601 to 10,000 counted; 1.2s finish.
- Phones: 14s. "Simulate again": about 10s on both.
- Phones keep at most 60 pens in flight, so their act 3 lands at a nearly even rate.
- Checkpoints: 10, 25, 50, 100, 250, 600, 1,000, 2,500, 5,000, 10,000.
- Settled step alphas run from 0.55 down to 0.10.
- Pen easings: sine for run 1, cubic out after.

## The store (`src/components/home/fan-store.ts`)
- One singleton owns the seed, the clock `t`, one rAF loop for every view, and the runs.
- Each run is taken from the seeded stream, in index order, no later than the frame its pen starts: the first 600 in full with their blocks (`next`), the rest as yearly values only (`nextYears`, the same random numbers).
- A run is counted when it lands: endings, per-year 48-bin histograms, reading bands.
- At a checkpoint the end figures are the 10th, 50th and 90th percentiles of the runs counted so far; at the finish, the per-year medians of all 10,000.
- It starts once 120px of a fan plot has been on screen for 300ms with the tab visible and the fonts ready.
- The clock runs only while a view is on screen and the tab is visible (dt restarts at 0, capped at 100ms), so it stops exactly where it is and continues on return.
- The store lives for the page load. React reads a snapshot at most 10 times a second.

## Views and canvas layers (`src/components/home/fan-view.ts`)
- Each view draws on a canvas (DPR capped at 3); every mark is a function of `t`.
- Layer 1, the live density field: a 10 x 48 canvas scaled up with smoothing, faded in from $1, absent for the first 600 runs and deepening after.
- Layer 2, the settled lines: offscreen front and back buffers; 0.9px ink through the yearly points, stamped when dry at the step alpha with a $1-fade gradient stroke. At a checkpoint the back buffer is rebuilt in slices of at most 3ms and cross-faded over 600ms with `lighter` (an exact linear blend). At the finish it takes the finished ramp.
- Layer 3, the live layer: drying lines over 500ms, ochre to ink in Lab; ink pens through an offscreen buffer, faded in from $1.
- Layer 4, the ochre pens: `--series-3`, 1.5px, month by month, the head interpolated in log value, a 3px head dot only while ten or fewer pens are in flight, no glow.
- The median is drawn once, at the finish. The rug is drawn in the density bar's strip.
- Pen colour: runs 1 to 10 are ochre. After that pens are ink, with one ochre pen in flight at a time (the next ochre run is launched after the last ochre one lands). This is the spec's fallback for a gaudy ochre front.
- Geometry is d3 (`line().context()`, `symbol`) and visx scales only.
- Theme switches and resizes rebuild synchronously, so there is never an empty frame.
- A CSS mask fades the top and bottom 28px of the plot.

## Lines and buckets (`src/components/home/fan-geometry.ts`)
- One ink, 0.9px.
- Runs are grouped in six buckets by the rank of their ending and drawn bucket by bucket: one style change per bucket, one stroke per run, so overlaps pool like ink.
- Alpha is `--fan-alpha` times the bucket's weight (1 in the middle, 0.45 in the outer buckets): a single-hue ramp.
- Every path fades in from $1 (alpha 0.15 at the start to 1 at a fifth of the plot; a destination-in gradient on the canvas, a mask in the still), so the knot where the runs meet stays clean.
- The still SVG groups paths by bucket so it matches the canvas.

## Density field
- Under the runs: where every counted run sits every second year, over the density bar's 48 log bins.
- The densest bin after 20 years is drawn at 0.11, normalised to the pinned seed's densest share (`DENSITY_REF`), so nothing rescales. It fades in from $1.
- The still's `FanDensity` is the same field as a blurred server SVG.

## Density bar (`src/components/home/fan-density-bar.tsx`)
- It sits in the `--strip` at the 20-year edge: a soft `--grid` track and no frame.
- While the first 600 land, the canvas draws a rug in it: a 1px tick per run, ochre for 500ms, then ink at 0.45.
- From 600, a @visx/gradient fades in (and the rug out). Its ink opacity is the share of the runs counted so far ending at that level over `DENSITY_REF` (48 log bins, from the store's histograms).
- 14 reading bands with plain dollar edges.
- Hover, tap or focus, and Up/Down, read a band ("1,434 of 10,000 runs ended between $3 and $4.", "of 4,812 runs so far" while it runs) in a tooltip (fading in over 150ms), and the drawn runs ending in that band are traced over the fan.
- It is a vertical `role="slider"`, 44px wide to a coarse pointer (`pointer-coarse:w-11`) so it is easy to tap.
- Its server HTML comes from the pinned seed's 10,000 runs (`SIM_BAR` in `src/components/home/fan-chrome.tsx`), which the first run ends on.

## Explorer (`src/components/home/fan-explorer.tsx`)
- A `role="slider"` with `touch-pan-y`; it reads any year over the drawn runs.
- Keys: arrows; Page Up/Down by 5; Home/End; Up/Down by rank; Enter or a tap follows a run; Escape. "Stop following" releases a followed run.
- The density bar sits at its 20-year edge as a sibling of the slider, so the bar's pointer and keys never reach the plot.
- One ghost button: "Finish the simulation" with FastForward while it runs; "Simulate again" with ArrowClockwise at rest (a new seed from `crypto.getRandomValues`). Finish fades the pens and drying lines out over 200ms.
- A polite live region announces only the end of a simulation the visitor asked for.
- It ends in the check rows (ruled rows): the median of the runs counted so far after 20 years (all 10,000 at rest, as the density bar reads them) against the median of the 1,629 real stretches.

## Figures
- Every simulated figure shown during a run is a statistic of the runs counted so far; numbers are never tweened.
- History's figures are named as history.

## Motion
- The fan runs its simulation in view of the visitor, once per page load: it starts when the plot is on screen, draws each of the first 600 runs with a pen as that run is computed (pen colours as under "Views and canvas layers"), counts the rest to 10,000, and stops (about 18s, 14s on phones).
- It runs only while the fan is on screen and the tab is visible, and continues from the same instant otherwise.
- "Finish the simulation" stops it at once; "Simulate again" repeats it with a new seed (about 10s). At rest nothing moves.
- Under `prefers-reduced-motion` it never runs: the finished state is shown, and "Simulate again" swaps in a new finished state without motion.

## Rejected
- d3 curves: they invent values between the yearly points and triple the still's HTML.
- Blend modes: the still could not match them.

## What the check pins (`scripts/check-montecarlo.mjs`, run by postbuild; a miss fails the build)
- Seeded runs, pinned.
- Every block against history.
- That `next` and `nextYears` draw the same runs.
- The checkpoint figures of the pinned seed, and 20 other seeds' spread.
- Every schedule profile: monotone times, pens at least 0.5s, the pens-in-flight cap, totals, the table's counts.
- The bootstrap's own percentiles.
- The copy's figures, among them the pinned seed's $1.48, $3.97 and $10.33.
- The knot: its stretches against `historicalStretches`, its first futures against the pool, the bands' far ends
- For 20 seeds, the knot's picks: each drawn line sits within 0.3 of a slice of its slice's centre, the highlight's past is in the top 10 percent by climb and its future a drawn line between the 85th and 95th percentile, the same seed repeats its picks, different seeds differ, and the hero seeds itself with `crypto.getRandomValues`.
- The comment at the top of the script lists every check in full.
