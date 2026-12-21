<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## About this site

- The personal site of a finance and economics student (Penn State, class of 2028). It should read as professional and intentional but not stiff: an undergrad's site, plain first-person copy, few sections, little motion.
- Home's first screen says who he is. Light ivory theme by default, dark opt-in.
- A Next.js static export (`out/`), deployed to GitHub Pages by `.github/workflows/deploy.yml`.
- The owner's Mac also has background design notes in `.claude/redesign/` (the full spec `design-v2.md`; `language/plan.md` on wording). `.claude/` is gitignored, so they are absent from a fresh clone and never required.

## Commands and checks

- Node 24 or later. Install with `npm ci`. Checks: `npm run lint` (ESLint), `npm run typecheck` (`next typegen` and `tsc --noEmit`) and `npm run build`.
- `npm run build` is `next build`, then `scripts/postbuild.mjs`, which writes the CSP and checks `out/`.
- Postbuild fails the build when:
  - `scripts/check-montecarlo.mjs` misses a pin (the fan's model and the Home knot);
  - the CSP check fails (an inline script it does not cover, its meta missing or not first in `<head>`, an unsafe `script-src` keyword, a script `src` that is not root-relative, `frame-src` other than `'none'`);
  - a page shows a banned character (see Copy) in its text, title, meta description or an accessible-name attribute (scripts and data blocks are not checked);
  - a link to an app that sleeps breaks the `ToolLinks` rules (see Links and icons);
  - an expected file is missing from `out/`, or a legacy copy (such as `/resume.pdf`) differs from its source;
  - `sitemap.xml` lists a URL that is not in `PAGE_ROUTES`, or a page in `FRONT_ROUTES` is not noindex.
- Postbuild only warns when `CURRENTLY.asOf` is more than 120 days old (or the footer's `data-now-as-of` is missing).
- There is no test runner: these three are the checks, and CI runs them on every pull request.
- Preview: `npm run dev` (localhost:3000), or after a build `npm run serve:out` (localhost:4173, serving `out/` as GitHub Pages does).
- A change is done when all three pass and anything visible has been checked in the browser in light and dark, at phone and desktop widths.

## How to work here

- Every push to `main` deploys the live site, so work on a branch and open a pull request.
- When a change alters a convention, update this file or the matching conventions file in the same pull request.
- Keep this file under 200 lines and well under 32 KiB: Codex stops reading project instructions there, and long files are followed less closely. Detail for one area goes in `docs/conventions/`.

## Read before you change

Each holds one area's detail; read it only when your work touches that area.
- Before changing the Home page or the knot (`src/components/home/hero*.tsx`, `knot-*.ts(x)`, `src/lib/knot.ts`), read `docs/conventions/home-knot.md`.
- Before changing the fan in Work's `#fan` (`src/components/home/fan-*`, `src/lib/montecarlo.ts`, `scripts/check-montecarlo.mjs`), read `docs/conventions/fan.md`.
- Before changing the header, nav pill, menu card, footer, page transitions, focus handling or the theme switch (`site-header`, `header-parts`, `nav-pill`, `pill-motion`, `page-sections`, `hash-links`, `page-transition`, `route-focus`, `site-footer` and `theme` in `src/components/site/`), read `docs/conventions/header-nav-motion.md`.
- Before changing a page's sections, its copy, a tool's entry or its links (`src/app/**/page.tsx`, `src/components/work/`, `src/components/experience/`, `strategy-guess*` and `moved-sections` in `src/components/home/`, `src/lib/tools.ts`), or a label, read `docs/conventions/pages-and-copy.md`.
- Before changing or adding a shared component, constant or formatter (`src/components/content/`, `src/components/ui/`, `contact`, `copy-email`, `page-end` and `resume` in `src/components/site/`, `src/lib/site.ts` and the formatters), read `docs/conventions/components.md`.
- Before adding a dependency, a page route or a generated asset, or touching `scripts/`, `next.config.ts` or `src/lib/fonts.ts`, read `docs/conventions/build-and-libraries.md`.

## Colour

- Tokens live in `src/app/globals.css` for both themes. Each is a literal OKLCH value, not HSL and without `var()` inside, so canvas can parse the computed value.
- Ground: ivory paper in light (hue 85), navy-black in dark (hue 258, chroma 0.016: black with depth, not a saturated navy). Ink: navy-black in light (hue 262), ivory in dark. Neither is green-tinted.
- Green (bank-note green, hue 158) is the accent only.
- shadcn names: `bg-background text-foreground`, `text-muted-foreground`, `bg-primary text-primary-foreground` (brand green: links, focus, slider fill, current nav underline), `bg-accent` (a neutral ink-alpha hover wash, never green), `border-border` (decorative rules only), `border-input`.
- `bg-primary-fill` is the solid green behind white text (the primary button and the skip link): equal to `--primary` in light, a calmer step in dark.
- Borders, gridlines and washes are ink with alpha, so they blend with any surface. In dark, depth comes from lighter surfaces (raised is a step above the ground), not shadows.
- Site names: `text-subtle` (tertiary text), `border-strong` (every control outline, chart axis, the footer's double rule), `bg-raised` (floating layers, fields), `bg-sunken` (tracks, wells, image placeholder), `bg-overlay`, `shadow-float` (the only shadow; floating layers only).
- Rules that run off into space fade at the open end: use `rule-t`/`rule-b` (globals.css, set through `--rule-*`), not `border-t`/`border-b`.
- A ruled list starts with a head rule (`--rule-head-width`, `--rule-head-color`; see `DefinitionList` in `docs/conventions/components.md`); its rows are hairlines.
- The footer's top rule is a 3px double rule in `border-strong`.
- Radii: 0 for plots and tables, 2px for controls (`rounded-sm`), 6px for popovers and tooltips (`rounded-lg`), 8px for the menu card (`rounded-xl`), fully round for the nav pills (the inner chip too). Nested radii: inner = outer minus the padding between them, clamped at 0.
- Data: `--series-1..4` (ink, blue, ochre, green), `--data-positive`, `--data-negative`, `--data-neutral` (neutral marks and reference lines), `--grid`, `--annotation`. Utilities: `text-data-negative`, `stroke-series-2`, `bg-grid` and so on.
- Canvas code gets sRGB through `src/components/charts/use-chart-colors.ts`, which resolves the computed value; redraw when `useTheme().theme` changes or on the window `ak:theme` event.
- Colour carries meaning: green means you can act on it; red is a negative number; blue and ochre appear only in charts and their legends, plus ochre for the Home knot's one highlighted line. Nothing else is coloured.
- Every text token passes 4.5:1 on background, raised, sunken and accent in both themes, and `border-strong` passes 3:1; re-check after changing a value.
- Tailwind's default palette, `text-xs` to `text-9xl`, `tracking-*` and `shadow-sm` and up are removed on purpose and do nothing. Do not use `dark:`: every colour is a token that flips with `<html data-theme>`.

## Type

- The faces are set in one place, `src/lib/fonts.ts` (next/font), which feeds `--font-display`, `--font-serif`, `--font-serif-italic` and `--font-sans` in globals.css. Name a family nowhere else.
- Baskervville (variable weight, normal only, lining figures): `type-display`, `type-h1`, `type-h2` and the header wordmark (`type-wordmark`) only.
- Source Serif 4 (opsz axis): h3, h4, lede, prose and the case-study figures. Its italic, used only by the one `<em>` in running text, is a separate instance (`--font-serif-italic`, not preloaded).
- Schibsted Grotesk: nav, buttons, labels, captions, tables and charts. Upright only.
- Latin subset. No `font-stretch` and no letter-spacing anywhere.
- Heading sizes, desktop from 640px / mobile: `type-display` 72/44 (Home's name only), `type-h1` 46/34 (page titles), `type-h2` 28/24, `type-wordmark` 20 (header only), `type-h3` = `type-h4` 21/19 (row titles, figure titles, subheads).
- Text sizes: `type-lede` 21/19 (only directly under an h1), `type-body` 18/17 (prose, serif), `type-small` 15/14 (nav, buttons, labels, meta lines, legends), `type-caption` 14/13 (captions, footnotes, axis labels, footnote refs), `type-figure` 52/40 (serif, case-study fact rows only), `type-figure-sm` (a 600 figure inside running text). Small and caption set the sans family themselves.
- `svg, figcaption, button, input, select, textarea, table, .ak-liveline` are sans by base rule. h1 to h4 elements get their style by default.
- Use one `type-*` per element; do not stack two. Nothing is set below 13px.
- Weights: 400 for running text, labels, nav, captions and figures; 600 for h2 to h4, buttons, `<strong>` and the current nav; 500 only on `type-display` and `type-h1` (Baskervville, not beside an icon). Baskervville h2 and the wordmark are 600.
- `tabular` gives lining proportional figures for figures, dates and tables. It is not tnum, because Schibsted's tnum gives `.`, `,` and `:` a full digit width.
- Measures: `max-w-measure` (34rem, prose), `max-w-lede` (31rem), `max-w-caption` (30rem), `max-w-h1` (20ch), `max-w-h2` (28ch).

## Links and icons

- `link` is the prose style (green, underlined); `nav-link` is the nav and footer style (muted, ink on hover, the current page in ink with a green rule).
- `TextLink` for internal links, `ExternalLink` for everything off-site.
- External links get the 14px `ArrowUpRight` after the label (`ExternalLink` adds it) and a hidden "(opens in a new tab)". No other icon appears in running text.
- Brand marks: only Phosphor `LinkedinLogo` and `GithubLogo`, only on links to the owner's LinkedIn and GitHub (the footer, Home's action row, About's `ContactLinks`; all from `PROFILES`).
- They all render the same way: a plain `<a target="_blank">` (not `ExternalLink`, the one exception to it), `inline-flex items-center gap-1.5`, no arrow, the hidden "(opens in a new tab)".
- The logo goes before the word: 16px (`size-4 shrink-0`), regular weight, `currentColor` (so it follows the link's colour and the theme), `aria-hidden`, beside `type-small` text. The word always stays: no logo alone, no other brand's mark, no colour.
- Résumé: use `ResumeLink` (text "Résumé (PDF)", opens the PDF in a new tab, no arrow since it is our own file) or `ResumeButton` ("Download résumé (PDF)", primary, DownloadSimple icon, downloads as `RESUME_FILENAME`), both from `@/components/site/resume`. Do not retype `RESUME_PATH`.
- Tools are linked, not embedded, and only through `ToolLinks` (`src/components/work/tool-links.tsx`): "Open site" (a plain `ExternalLink` to the tool's own site, `open` in `@/lib/tools`), then "Source code".
- An app that sleeps (Tie-Out and VERITAS, on `*.streamlit.app`) is not the first link: its `fallback` page comes first, then "Open the live app", "Source code" and `WAKE_NOTE` under them.
- Postbuild fails the build if a sleeping app is the first link, has no note beside it, or is linked outside `ToolLinks`. Do not ping or probe one: the colophon promises no outside requests, and the CSP blocks them. The full rules are in `docs/conventions/pages-and-copy.md`.
- At most one primary button per page (the résumé button).
- Icons are Phosphor, `currentColor`, 20px in primary and icon buttons and 16px in ghost buttons; import from `@phosphor-icons/react/dist/ssr` in server components. Weight follows the adjacent text: regular next to 400, bold next to 600 (buttons).
- Icon-only buttons need an `aria-label` and a tooltip. Use icons, not text glyphs (arrows, checks, carets).

## Layout

- The root layout wraps `<main>` in `site-container` (1200px plus 20/32/48px gutters).
- `site-grid` is 12 columns from 768px (gap 16/24). Spacing is Tailwind's 4px scale, using only 1, 2, 3, 4, 6, 8, 12, 16, 24, 32.
- Rhythm: `mt-section` (96/64px between sections), `pt-page-top`, figures `my-12`.
- Everything is left-aligned, with no justification. Two things are centred: the header's nav pill and the knot's "Today" label.
- Every `[id]` lands 24px below the top of the viewport. Size viewport-bound things with `dvh`/`dvw`, not `vh`.
- Home is one screen: the name, the lede, one action row, the knot and its fine print, then the footer.
- The header is 64/56px, static, with no border, and nothing on the page is sticky. It holds the wordmark, the centred nav pill (`NavPill`; on phones `NavMenu`, which grows into the menu card), Résumé (PDF) and the theme button.
- The footer holds the name, location, status line, "Updated Month YYYY" and the links.

## Components

- Use these before making a new one. Import each from its own file (there are no barrel files).
- Content (`src/components/content/`): `PageHeader` (h1, lede, meta), `Section` (h2), `Portrait`, `ChapterLayout`/`ChapterWide` (case chapters), `Prose`, `MetaLine`, `MutedParagraph`, `keepRangesTogether`, `TextLink`, `ExternalLink`, `DefinitionList`, `FigureFrame`/`Legend`, `FootnoteRef`/`FootnoteList`, `RowList`/`Row`/`TitleWithYear`.
- Site (`src/components/site/`): `NextPage`, `CasePager`, `ContactLinks`, `ProfileLink`, `CopyEmailButton`, `ResumeLink`, `ResumeButton`.
- UI (`src/components/ui/`, restyled shadcn): `Button`, `Popover`, Tooltip (and `IconTooltip`), `SegmentedControl`, `ToggleChip`, `SliderField`.
- Deliberately absent: Sheet, Dialog, Select, toasts, Card, Badge, Table, Tabs, Command, Carousel, HoverCard, NavigationMenu, Switch, Input.
- Constants (URLs, the email, the résumé path, pages, `CURRENTLY`) come from `@/lib/site`; do not retype them.
- Dates and ranges through `@/lib/format` (`formatRange`, `MONTHS`, `MONTHS_LONG`); numbers through `@/lib/sentiment-format` (`formatSigned`, `formatPercent` and the rest), with no local copies.
- Page metadata through `pageMetadata` and `pageTitle` (`src/lib/metadata.ts`).

## Charts

- Charts and lines come from chart libraries: Liveline (`liveline`, canvas) for time-series lines that replay or stream; visx (`@visx/scale`, `shape`, `axis`, `grid`, `annotation`, `responsive`, `text`, `gradient`) for everything else (bars, bands, annotations, static annotated lines).
- No hand-rolled geometry: no `<path d>` maths, DOM bars or CSS bars.
- Colours come from the data tokens at alpha 1. Axes are `border-strong`, gridlines `--grid`, labels `type-caption text-subtle`; end labels carry a `--background` halo.
- Charts render their final state on mount (no draw-in).
- Two exceptions animate: the knot on Home (an object, not a chart), and the fan in Work's `#fan`, which draws itself once because there the drawing is the computing.

## Motion

- One system, all of it off under `prefers-reduced-motion` (`useReducedMotion` for canvas).
- Page changes move `<main>` only (a shared-axis move along the pill, a cross-fade otherwise); the header and footer never move.
- The theme switch cross-fades once; popovers and tooltips fade only, with no travel.
- Hover changes colour and underline only (120ms). Icon swaps (Moon/Sun, Copy/Check) cross-fade with a 3px blur inside `icon-swap` (180ms).
- Four exceptions:
  - the phone menu card grows out of the header pill and shrinks back into it;
  - on the desktop nav pill, the current chip slides to the new segment on a route change;
  - the Home knot builds once in view, and a soft light travels along its highlight;
  - the fan runs its simulation once per page load, in view.
- Nothing else moves: no autoplay, no entrance animations, no ambient animation (beyond the knot's light), nothing on scroll, no ticking clocks.

## Copy

- Plain, first person, short sentences, as a person writes: no slogans, taglines, jokes or filler.
- Change a fact, number, date, name or claim only when the owner gives the new one; add contact details only when the owner supplies them.
- Visible text (and aria-labels, titles and metadata) uses only straight quotes and apostrophes.
- Banned characters: em dash, en dash, ellipsis character, curly quotes, dagger, section sign, arrows, multiplication sign, approximately-equal, plus-minus, tilde and middle dot.
- The build catches all of these except arrows other than left and right (U+2190, U+2192), which rely on this rule alone.
- The real minus sign U+2212 is allowed only as the sign of a number (`formatSigned`).
- Ranges in words: "Jan to May 2026", "Oct 2024 to present", "2019 to 2023", "$6M to $13M" (`formatRange`).
- Approximations: "about 6.5M". Dates: "Dec 7, 2026" in meta, "April 9, 2025" in prose, "May 2028 (expected)".
- Terms: "buy and hold" (noun); "Résumé (PDF)"; "Experience" (not "Record"); "case study"; "holdout", glossed on first use in each place a general reader meets it ("the days the model never saw"); "vs" without a period in labels; "points", not "pts"; "email".
- List rows lead with the action. At most one invitation ("tell me", "email me") per page.
- Contact and "Open to" are stated plainly (`CURRENTLY.openTo`).
- No "question", "ask" or "mistake" framing in headings, metadata or the hero, and no "quiet" or "real" in visible copy.
- About names only India as where he grew up, not a city or state. The summer research is not called a Smeal post.
- Home's and Work's search descriptions do not give away the guess's answer: they say what the study is, not how it ended.

## Patterns to avoid

- All-caps, eyebrows above titles, section numbers, "WORD: fragment" labels.
- Middle-dot joins: use commas.
- Single-word italic or colour emphasis in headings; arrows appended to labels.
- Cards, badges and inline shadows.
- Pills, with one exception the owner asked for: the header's navigation pill (desktop segments or the phone menu pill, not both at once), neutral, not green, not used for status or decoration (its look: `header-nav-motion.md`).
- Status dots, coloured left borders, green fills, stat walls, monospace.
- Brand marks, except the monochrome LinkedIn and GitHub logos on their own links.
- Rules between sections (space separates them). The only ruled elements are the fan's check rows, row lists, definition lists, the case-study chapter rule (from 1024px) and the footer rule.

## Labels

- Verb first, sentence case: "Download résumé (PDF)", "See my work", "Open site", "Copy email" (which becomes "Copied"; the label is a polite live region, no toast).
- The phone menu pill is the one control labelled by a noun: the current page's name (its accessible name adds ", menu").
- The theme switch in the menu card reads "Switch to dark theme" or "Switch to light theme".

## Code

- Server components by default; `"use client"` only on interactive leaves.
- The CSP is `script-src 'self'`, so inline scripts are blocked: no inline `next/script`, no `dangerouslySetInnerHTML` scripts, no next-themes. The one exception is the Person `application/ld+json` data block in the layout, which is never executed. Inline `style` is fine.
- Theme is `public/theme.js` plus `useTheme()` from `@/components/site/theme`.
- Styling lives in Tailwind classes in the components. `globals.css` holds only tokens, `@theme`, the `type-*`/`link`/`nav-link`/layout utilities, base element styles, the view-transition rules and print.
- The single focus style is global (a 2px `--ring` outline, 2px offset). Do not add `outline-none` or `ring-*` focus styles to interactive elements. Programmatic focus targets (`tabindex="-1"` headings, `main`) show no ring.
- Build and library detail: `docs/conventions/build-and-libraries.md`.
