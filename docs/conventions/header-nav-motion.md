# Header, navigation, footer and motion

The header on desktop and phone, the nav pill, the phone menu card, the section jump, the footer, and the site's motion: page transitions, focus after a route change, the theme fade, popover and tooltip fades, the pill and card animations and where their code lives.

It governs `src/components/site/site-header.tsx`, `header-parts.tsx`, `nav-pill.tsx`, `pill-motion.ts`, `page-sections.tsx`, `hash-links.tsx`, `page-transition.tsx`, `route-focus.tsx`, `site-footer.tsx` and `theme.tsx` (all in `src/components/site/`), plus the view-transition rules in `src/app/globals.css`. The knot's and the fan's motion are in `home-knot.md` and `fan.md`.

## Header from 768px
- Its height and placement are under Layout in AGENTS.md.
- Three columns, `minmax(0,1fr) auto minmax(0,1fr)`: the wordmark left, the nav pill at the true centre of the row, Résumé (PDF) and the theme button on the right.
- The pill's look: a neutral `bg-raised` pill with a `border-strong` edge and no shadow, the current page on a `bg-background` chip with a hairline; never green. Only one of the two pills shows at a time (desktop segments or the phone menu pill).
- The nav pill is `NavPill` in `src/components/site/nav-pill.tsx`: Home, Work, Experience, About as segments (`NAV_ITEMS`), the current one on an inner chip. No segment is current on the colophon and the 404.
- The wordmark and the header Résumé (PDF) link (`src/components/site/header-parts.tsx`) are always in the DOM. On `/` only they are hidden (opacity 0, `inert`, `aria-hidden`, faded on the page change's timing), so nothing shifts. On phones Home's left cell is empty and the menu pill stays right.

## "Go to a section" (case studies)
- Only on the case studies (`hasSections` in `src/components/site/page-sections.tsx`: the `CASES` routes).
- From 1024px a ghost icon button ("Go to a section", ListBullets, tooltip) sits 8px right of the pill, absolutely placed so the pill keeps its size and centre.
- It opens a popover (fade only) listing the page's h2 sections, read from the rendered `<main>` when it opens. Each links to the `section[id]` its h2 labels, else to the h2's id.

## Header below 768px
- Wordmark left, the phone pill right (`NavMenu`: the current page's name, "Menu" on the 404, plus a caret).
- The pill is 36px tall with a 44px hit area (a `before:` pseudo-element).
- The pill grows into the menu card: Home, Work, Experience, About, Résumé (PDF); on a case study a "Go to a section" disclosure row (closed each time the card opens; it opens the same list inline, 44px rows); then Copy email and the theme switch (44px rows like the rest).
- The card scrolls inside itself if it would pass the viewport's bottom.
- There is no separate Menu button and no scroll-spy.
- Route changes and growing past 768px close the menu card.

## Section links
- Section links jump through `jumpTo` (`src/components/site/hash-links.tsx`: push `#id`, scroll 24px from the top, focus the section), and focus stays on the section.

## Footer
- In order: the name line; the location line; `CURRENTLY.statusLine` ("Open to opportunities", plain text); "Updated Month YYYY" (`SITE_UPDATED_LABEL`, the last commit); then the links (see Links and icons in AGENTS.md for which links and how LinkedIn and GitHub render).
- Footer links: Email, Résumé (PDF) and Colophon as text, then LinkedIn and GitHub with their logos. On mobile they fill two columns top to bottom, so the two with logos share a column.
- The footer is Home's contact close.

## Page transitions
- Page changes move `<main>` only (`PageTransition` in the root layout: React `<ViewTransition>` whose `default` is keyed by transition type). Skipped while the tab is hidden. The header and footer never move.
- Links along the pill (the pill's segments, the wordmark and the phone menu's page rows) pass `transitionTypes` from `navTransition` (`pill-motion.ts`) by pill order (Home 0, Work 1, Experience 2, About 3): "nav-forward" or "nav-back".
- Those run a shared-axis move: the old `<main>` fades out over 140ms, cubic-bezier(0.4, 0, 1, 1), moving 12px against the direction of travel; the new one fades in over 260ms, cubic-bezier(0.22, 1, 0.36, 1), from 12px on the travel side, after 60ms.
- Every other link keeps the plain cross-fade: 120ms out, 160ms in after 40ms.
- Back and Forward run no transition (Next skips view transitions on history traversal).
- The timings live in `pill-motion.ts` (`PAGE_MOTION_VARS`, custom properties on `<html>` that globals.css reads).
- Only `<main>` is captured (the root has `view-transition-name: none` except during the theme fade), so the header and footer stay clickable.
- `PageTransition` re-sends a press that lands on no control while a transition runs, so clicks are never lost.

## Focus after a route change
- `RouteFocus` focuses the URL's `#id`, or `<main>`.
- On Back or Forward it focuses the id only if it is in view, else `<main>`, without scrolling.
- Focus is never left on `<body>`.

## Theme fade
- The theme switch cross-fades once: 150ms, `document.startViewTransition`, every promise handled.
- A second press during the fade toggles again.

## Popovers and tooltips
- They fade only (150ms in, 100ms out), no travel.

## Phone menu card motion
- The card grows out of the header pill and shrinks back into it: clip-path from the pill's box to the full card, 240ms, cubic-bezier(0.22, 1, 0.36, 1), surface opacity over the first 90ms, the body fading in from 80ms.
- Closing runs the clip back to the pill in 140ms, accelerating, fading over its second half.
- The card centres on the pill, sliding sideways only to stay 16px inside the viewport, and its top row repeats the pill in place.
- The pill itself never moves.
- Opening is by click, tap or key only, never hover.

## Desktop chip and header items
- On a route change the current chip slides to the new segment: FLIP, transform only, 260ms, cubic-bezier(0.22, 1, 0.36, 1), starting on the page change's frame so chip and page arrive together. It runs to and from Home like any segment; not on first load.
- The wordmark and the header Résumé (PDF) link fade to and from Home on the page timing (out 140ms, in 260ms after 60ms; `fadeHeaderItem`), retargetable, instant under reduced motion.
- Labels reserve their 600 width, so the pill never changes size.
- Hover only turns the text ink.

## Interrupting the pill animations
- Both pill animations are interruptible: a new input mid-way retargets from what is on screen, never snapping to an end or queueing.
- A route change mid-slide starts the next slide from the chip's current box (read from the running slide's eased progress).
- Tapping the pill, Escape, an outside tap or a route change mid-open turns the card around from its computed clip and opacities. So does opening mid-close (a closing popover lets taps through to the pill). The time is scaled to the distance left.

## Where motion code lives
- All pill and header motion lives in TypeScript in `src/components/site/pill-motion.ts`: timings, easings, the clip radius, `slideChip`, `unfold`, `fadeHeaderItem`, `navTransition`, the page timings. It uses the Web Animations API and reads reduced motion there, which skips `animate()`. `nav-pill.tsx` only calls it.
- globals.css keeps just two things Radix forces: the no-op `fold-hold` animation (Presence waits for a CSS animation before unmounting the closing card; its duration is `--fold-ms`, set inline from `CLOSE_MS`) and the rule letting taps through a closing popover's wrapper.

## Hover and icon swaps
- Hover and icon-swap timings apply to every component, so they are under Motion in AGENTS.md.
