# Home and the knot

Home's one-screen layout and the knot drawn behind it: its data, sampling, drawing, scale, masks, labels, fine print, highlight, build, travelling light, reduced motion, no-JavaScript behaviour and accessibility.

It governs `src/app/page.tsx`, `src/components/home/hero.tsx`, `src/components/home/hero-knot.tsx`, `src/components/home/knot-canvas.tsx`, `src/components/home/knot-view.ts` and `src/lib/knot.ts`. The intro's copy is in `pages-and-copy.md`; the fan the knot shares its bootstrap with is in `fan.md`.

## What Home holds
- Home is one screen and nothing else: the name (`type-display`), the lede, one action row (the résumé button, LinkedIn, GitHub) and the knot; then the knot's fine print with "Draw again" and "Read more"; then the footer, which is Home's contact close.
- Home has no fact table, no sections and no Next row.
- In the header, the wordmark and the Résumé (PDF) link are hidden on `/` (see `header-nav-motion.md`).

## The stage from 1024px
- The knot is the whole first screen. The stage (`--stage-h` in `src/components/home/hero.tsx`: `100dvh` minus the 64px header, clamped to 560px to 1400px) spans the window edge to edge, from under the header to the bottom of the first screen.
- The stage sits behind the intro. The intro sits in the stage's top left, inside the container, above the canvases, so its text and links stay selectable and clickable.
- Today, where every line meets, sits on the page's centre axis, 48 to 52 percent down the stage. It moves lower only where the action row's reach crosses the axis, and then sits 12px below that reach. The soft block under the name and paragraph never pushes it.
- From 1024px to 1280px the links sit under the résumé button, so the action row stays clear of Today.
- The result: the drawing rises toward the intro and comes up beside and just under the action row; the pasts come in low from the left and the futures fan up into the top right.
- The labels run along the stage's bottom edge, padded by the gutter, the first and last near the window's edges. The fine print follows just below the stage, in the container.

## Below 1024px
- The order is stacked: the intro, then the knot, then the labels under it.
- The knot rises under the action row: by 40px on phones and 96px from 640px, so it comes up beside the row's links.
- The same soft-edged mask softens it under the name and the paragraph and cuts it out around the button and links. Today sits below the reach of the button or links where they cross the centre axis.
- It is still edge to edge: 320px tall on phones, 496px from 640px.

## Centring
- "Today" is centred on the page's axis; the rest of the hero stays left-aligned. (The header's nav pill is the site's only other centred thing.)

## Data
- The knot is an object, not a chart: no axes, figures, counters or end labels.
- `src/lib/knot.ts` has no imports and is importable from Node.
- Left side: every 20-year stretch of the Shiller index (1,629, one per monthly start, sampled yearly), rescaled to end at Today.
- Right side: 10,000 runs of the fan's bootstrap (`nextYears`, see `fan.md`) from a fresh seed (`crypto.getRandomValues`) on every load and every "Draw again", so no two visits draw the same lines.
- One log scale serves both sides.

## Which lines are drawn
- Line count per side: 30 on phones (below 640px). From 640px, one line per 26px of the box's width in steps of 4, from 44 to 72 (`knotLineCount` in `src/lib/knot.ts`: 56 at 1440px, 72 from 1820px), so a wide screen is as rich as a laptop.
- Sampling is stratified random on the far end: the 3rd to 97th percentile range is cut into equal slices and one line is taken from each, jittered at random within 0.3 of a slice around its centre so neighbours never stack.
- The jitter is seeded from the same seed through `knotRandom`, so the past side's lines change too.
- Each drawn past is joined at Today to a drawn future as one string (`knotStrings`): the past of rank i, lowest first, goes to the future of rank n - 1 - i.

## How a string is drawn
- One stroke of 0.75px ink, warmed a fifth of the way to `--series-3` in Lab, at alpha 0.24 - 0.15 * dist (dist is 0 at the median rank and 1 at the extremes).
- Each half is a d3 `curveBasis` through a point every 4 years, and the two halves join at Today.
- Curves are flattened once per layout into points, so a string can be drawn part of the way.
- The knot is the one place a d3 curve is used, since its lines are not read as values.
- Under the strings: the 10th to 90th percentile band (alpha 0.035) and the 25th to 75th band (alpha 0.045) of all stretches or all runs.

## Scale and box
- The log scale is fitted so the drawn lines and the highlight fill the box between the room kept at its top and bottom (the labels' strip, when the labels sit in the box).
- Today sits where the rise above it and the fall below it share the height (the real pasts fall about as far as the futures rise), held 48 to 52 percent down the stage from 1024px.
- Today is never inside the reach of an action-row zone that crosses the centre axis (it then sits 12px below it), so neither the dot nor the lines meeting it are cut. The soft block under the name and paragraph does not move Today.
- The box spans the window edge to edge at every width, with no cap. Its width is `--page-w`, set from `documentElement.clientWidth` so a classic scrollbar never causes a sideways scroll.
- Before hydration `--page-w` is the container's width; the box and its labels are invisible then, so nothing jumps or counts as a layout shift as it widens.
- The box is centred on the container, so Today stays on the page's centre axis.
- The line ends reach the window's edges, where a CSS mask fades both canvases into the ground over the last 5 percent (16px to 96px); from 1024px the mask also fades the top 32px and bottom 24px.

## Cut-outs around the intro
- The intro's zones are taken out of the canvases on every frame by `cutClear` in `src/components/home/knot-view.ts`: one `destination-out` draw of a mask rendered once per layout, with cosine-eased soft edges.
- The name and the paragraph (`data-knot-clear`) form one block that keeps a sixth of the ink: 12px around it, then a 96px soft edge. It is cleared within 20px of Today and fades back over 44px, so the knot's point keeps its ink.
- The action row's controls (`data-knot-solid`: the button, LinkedIn and GitHub), one zone per visual row, are cut out of the strings fully: 8px, then a 24px soft edge. The bands' wash first fades out around them over 96px, so it never steps.
- The highlight's canvas keeps the soft block's softening but is not cut by the action row, except a small cut (4px, then 8px) around a control the gold line itself would cross.
- The zones are measured from the rendered intro on resize and when the fonts load.

## Labels
- "20 years ago", "Today" and "20 years from now", in caption size, muted, padded by the gutter.
- From 1024px they run along the stage's bottom edge; below that, under the box.

## Fine print and "Draw again"
- The fine print and the button stay in the container.
- The fine print is small, muted, `max-w-measure`: one paragraph and a native `<details>` "Read more", which reads "Read less" while open (CSS on `[open]`, no script).
- It says what each side shows, the bands, "Neither side is a forecast", and has one link, "How the simulation works", to `/work#fan`. The full method and source are in `#fan`.
- In the figcaption, one row: "Draw again", a ghost button with ArrowClockwise like "Simulate again", floated left so the native "Read more" summary sits beside it and the disclosure opens below the row.
- "Draw again" gives the futures a new seed, re-picks the highlight and restarts the build. If less than half the stage is on screen it scrolls the stage into view (smooth; instant under reduced motion). A polite live region says "New lines drawn."

## The highlight
- On its own canvas, the last string of the build.
- Its past is picked at random from the top 10 percent of stretches by climb; its future is picked at random among the drawn futures ending between the 85th and 95th percentile.
- Drawn as 2px `--series-3` over a 5px `--background` edge, with an ink dot at Today. No end dots: the ends fade into the ground.
- The highlight is the one ochre line on Home (see Colour in AGENTS.md).

## The build
- The knot builds once, in view (`knotSchedule` in `src/lib/knot.ts`).
- From its first frame the four bands and the ink dot at Today are there, never faded in.
- The first time half of the knot is on screen, the strings draw, each whole from 20 years ago through Today to 20 years out over 1.0s with a smoothstep (fastest at Today).
- Order: the median string first, then alternating outward, the extremes last; their starts are spread evenly from 0.5s to 2.9s, so the ink is done at 3.9s.
- Then the gold string draws the same way from 4.0s to 5.2s, the end of the build.
- Phones (below 640px): 0.7s a string, starts from 0.2s to 1.3s (ink done at 2.0s), the gold string from 2.1s to 2.9s.
- The whole frame is redrawn each tick (no incremental strokes).

## The travelling light
- From 0.7s after the build, a soft light travels along the gold string left to right, rests 4s, and repeats. It is the site's one ambient animation.
- Duration: 3.5s on a highlight up to 1,500px long, longer with the square root of its length beyond that, at most 5s, so its speed stays calm on a wide screen. It is eased.
- Look: a faint 7px ochre haze and a 2px core of the ochre token lifted in Lab lightness, drawn source-over, because a `lighter` blend washes out to white on ivory.
- The gold line itself never changes width.

## Clock
- The knot's clock runs only while the knot is on screen and the tab is visible (dt capped at 100ms, restarting at 0), so the build and the light stop exactly where they are and continue on return.

## Reduced motion
- Under `prefers-reduced-motion` the knot never animates: the finished knot and a static ochre highlight, no light.
- "Draw again" then swaps in the new futures without motion.

## Without JavaScript and accessibility
- With JavaScript off the knot is hidden and the stage keeps no height (the figure is hidden without JavaScript).
- The canvas is `role="img"` with a plain aria-label: counts only, no simulated figure.

## What the build check pins
- `scripts/check-montecarlo.mjs` checks the knot; the list is in `fan.md` under "What the check pins".
