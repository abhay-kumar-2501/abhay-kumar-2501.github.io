<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Site conventions

Personal site of a finance and economics student (Penn State, class of 2028). It must read as professional and intentional but not stiff: an undergrad's site, plain first-person copy, few sections, little motion. The first screen of Home says who he is. Light warm theme by default, dark opt-in. The full spec is `.claude/redesign/design-v2.md` (local notes: `.claude/` is gitignored, so it is not in the repo).

### Colour (tokens in `src/app/globals.css`, both themes)
- All tokens are literal OKLCH values (never HSL, never `var()` inside a token), so canvas can parse the computed value (`use-chart-colors.ts` resolves them to sRGB). The ground is neutral warm paper white (light) and neutral near-black (dark): never green-tinted. Green is the accent only.
- shadcn names: `bg-background text-foreground`, `text-muted-foreground`, `bg-primary text-primary-foreground` (brand green: links, primary button, focus, slider fill, current nav underline), `bg-accent` (a neutral ink-alpha hover wash, never green), `border-border` (decorative rules only), `border-input`.
- Borders, gridlines and washes are ink with alpha, so they blend with any surface. In dark, depth comes from lighter surfaces (raised is a step above the ground), not shadows.
- Site names: `text-subtle` (tertiary text), `border-strong` (every control outline, chart axis, the ledger's top and double rule), `bg-raised` (floating layers, fields), `bg-sunken` (tracks, wells, image placeholder), `bg-overlay`, `shadow-float` (the only shadow; floating layers only).
- Rules that run off into space fade at the open end: use `rule-t` / `rule-b` (globals.css; `--rule-color`, `--rule-style`, `--rule-width`, `--rule-fade`) instead of `border-t`/`border-b` on open-ended rules. Nested radii: inner = outer minus the padding between them.
- Data: `--series-1..4` (ink, blue, ochre, green), `--data-positive`, `--data-negative`, `--data-neutral` (neutral marks such as the Experience timeline bars), `--grid`, `--annotation` (literal OKLCH like every token; canvas code gets sRGB through `use-chart-colors.ts`, which resolves the computed value; redraw when `useTheme().theme` changes or on the window `ak:theme` event). Utilities: `text-data-negative`, `stroke-series-2`, `bg-grid` ...
- Colour means something: green = you can act on it; red = a negative number; blue and ochre only inside charts and their legends. Nothing else is coloured.
- Every text token passes 4.5:1 on background, raised, sunken and accent in both themes; `border-strong` passes 3:1. Re-check if you change a value.
- Tailwind's default palette, `text-xs...text-9xl`, `tracking-*` and `shadow-sm...` are removed on purpose; they do nothing. Never use `dark:`; tokens flip with `<html data-theme>`.

### Type (two families, chosen in `src/lib/fonts.ts`)
- The faces are set in one place: `src/lib/fonts.ts` (next/font; CSS variables `--font-serif-family`, `--font-serif-italic-family`, `--font-sans-family`) feeds `--font-serif`, `--font-serif-italic` and `--font-sans` in globals.css. Source Serif 4 (opsz axis) for the name, headings, lede and prose; Schibsted Grotesk for nav, buttons, labels, the ledger, captions, tables and charts. Source Serif has normal and italic (italic only for the one `<em>` in running text; it is a separate next/font instance, `--font-serif-italic`, not preloaded, used by `em`); Schibsted is upright only; latin subset. Never name a family elsewhere. No `font-stretch`, no letter-spacing.
- Sizes per breakpoint (desktop from 640px / mobile): `type-display` 64/42 (home name only), `type-h1` 44/34 (page titles), `type-h2` 28/24, `type-h3` = `type-h4` 21/19 (row titles, figure titles, subheads), `type-lede` 21/19 (only directly under an h1), `type-body` 18/17 (prose; serif), `type-small` 15/14 (nav, buttons, labels, meta lines, legends; sans), `type-caption` 14/13 (captions, footnotes, axis labels, footnote refs; sans), `type-figure` 52/40 (serif, case-study fact rows only), `type-figure-sm` (a 600 figure inside running text). Display to lede and body are serif; small and caption set the sans family themselves. `svg, figcaption, button, input, select, textarea, table, .ak-liveline` are sans by base rule. h1 to h4 elements get their style by default. Never stack two `type-*`. Nothing below 13px.
- Weights: 400 (running text, labels, nav, captions, figures) and 600 (h2 to h4, buttons, `<strong>`, current nav). 500 only on `type-display` and `type-h1` (serif, never beside an icon).
- `tabular` = lining proportional figures for figures, dates, tables (not tnum: Schibsted's tnum gives . , : a full digit width). Measures: `max-w-measure` (34rem prose), `max-w-lede` (31rem), `max-w-caption` (30rem), `max-w-h1` (20ch), `max-w-h2` (28ch).

### Links and icons
- `link` (prose: green, underlined) and `nav-link` (nav and footer: muted, ink on hover, current page ink with a green rule). `TextLink` for internal links, `ExternalLink` for everything off-site.
- External links get the 14px `ArrowUpRight` after the label (ExternalLink does it) and a hidden "(opens in a new tab)". No other icon in running text. Brand marks (LinkedIn, GitHub logos) are not used anywhere; the word carries the link.
- Résumé: always `ResumeLink` (text "Résumé (PDF)", opens the PDF in a new tab, no arrow since it is our own file) or `ResumeButton` ("Download résumé (PDF)", primary, DownloadSimple icon, downloads as `RESUME_FILENAME`), both from `@/components/site`. Never retype `RESUME_PATH`.
- Tools are linked, never embedded: "Open site" is a plain `ExternalLink` to the tool's own site (`toolById(id).open` from `@/lib/tools`). The footer is text only: its LinkedIn and GitHub links open in a new tab with the hidden "(opens in a new tab)" text and no arrow icon (the one exception to `ExternalLink`).
- One primary button per page at most (the résumé button). Phosphor, regular weight, `currentColor`; 20px in primary and icon buttons, 16px in ghost buttons. Import from `@phosphor-icons/react/dist/ssr` in server components. Icon-only buttons need `aria-label` + tooltip. No text glyphs as icons (arrows, checks, carets).

### Layout
The root layout wraps `<main>` in `site-container` (1200px + 20/32/48px gutters). `site-grid` = 12 columns >=768px (gap 16/24). Spacing scale is Tailwind's 4px steps; use only 1, 2, 3, 4, 6, 8, 12, 16, 24, 32. Rhythm: `mt-section` (96/64px between sections), `pt-page-top`, figures `my-12`. Everything left-aligned; no centring, no justification. Every `[id]` lands 24px below the top of the viewport. Header 64/56px, static, no border. Left: wordmark, then the status line (StatusLine, from 768px). Right: Work, Experience, About, Résumé (PDF), theme. Below 768px the status line's text sits in the Menu sheet. Footer: name line, location line, then "Updated Month YYYY" (`SITE_UPDATED_LABEL`, the last commit), text links.

### Content primitives (`@/components/content`)
`PageHeader` (h1, lede, meta line with unbreakable date ranges; `back` for case pages; `display` on home), `Section` (h2; `sub` only for a fact, never a tagline), `Ledger` (Home hero only: label/value rows, strong top rule, accountant's double rule; `figure` and `action` per row), `Portrait` (the owner's photo from `PORTRAIT` in `@/lib/site`, 4:5; renders nothing while `src` is null), `ChapterLayout` + `ChapterWide` (case chapters with the holdout line), `Prose`, `MetaLine` (comma-joined), `PullLine` (quiet muted paragraph), `TextLink`, `ExternalLink`, `DefinitionList` (9rem labels, row rules, no double rule), `FigureFrame` + `Legend` (title with `titleAs`, legend left under the title, plot, "Fig. N." caption, source in subtle), `FootnoteRef` (client) + `FootnoteList`, `RowList`/`Row` (bordered rows; `id`, `end`, `meta`, `actions`), `keepRangesTogether`. Site pieces (`@/components/site`): `NextPage`, `CasePager`, `CopyEmailButton`, `StatusLine`, `ResumeLink`, `ResumeButton`. Constants in `@/lib/site` (never retype URLs or the email). What I'm doing now lives only in NOW (line, asOf, studying, optional workingOn, openTo); the status line, the Menu sheet and About's Currently read it. Update asOf whenever any of it is checked; postbuild warns when it is more than 120 days old. `formatRange(start, end)` in `@/lib/format`. Metadata: `pageMetadata({ title: pageTitle("Experience"), description, path, type })` (case studies pass `type: "article"`); titles read "Experience | Abhay Kumar", Home is "Abhay Kumar".

### UI primitives (`@/components/ui`, restyled shadcn)
Button (`primary` | `outline` | `ghost`; sizes `default` 44px, `icon`, `icon-sm`; labels at 600), Sheet, Popover (footnotes and the status panel), Tooltip (+ `IconTooltip`), `SegmentedControl`, `ToggleChip`, `SliderField`. Nothing else: no Dialog, Select, toasts, Card, Badge, Table, Tabs, Command, Carousel, HoverCard, NavigationMenu, Switch, Input. Radii: 0 plots and ledger, 4px controls, 8px popover/tooltip, 12px sheet. Size viewport-bound things with `dvh`/`dvw`, never `vh`.

### Charts
All charts and lines come from chart libraries: Liveline (`liveline`, canvas) for time-series lines that replay or stream, visx (`@visx/scale`, `shape`, `axis`, `grid`, `annotation`, `responsive`, `text`) for everything else (bars, bands, annotations, static annotated lines). No hand-rolled geometry (`<path d>` maths, DOM or CSS bars). Colours from the data tokens at alpha 1; axes `border-strong`, gridlines `--grid`, labels `type-caption text-subtle`; end labels carry a `--background` halo. Charts render their final state on mount (no draw-in).

### Motion
One system. Page changes cross-fade `<main>` (`PageTransition` in the root layout: React `<ViewTransition default="page-fade">`, 120ms out, 160ms in; skipped while the tab is hidden); header and footer never move. The theme switch cross-fades once (150ms, `document.startViewTransition`, every promise handled; a second press during the fade toggles again). The mobile sheet, popovers and tooltips fade only (150ms in, 100ms out), no travel. One exception: the status panel unfolds from its own line (clip-path from the trigger's box to the full panel, 220ms, cubic-bezier(0.22, 1, 0.36, 1), opacity over the first 120ms) and closes with the usual 100ms fade. Opening is click, tap or key only, never hover. Hover: colour and underline, 120ms. Icon swaps (theme Moon/Sun, Copy/Check) cross-fade with a 3px blur inside `icon-swap` (180ms). Phosphor weight follows the adjacent text: regular next to 400, bold next to 600 (buttons). No autoplay, no ambient animation (the Home paper is still), nothing on scroll, no entrance animations, no ticking clocks, no sticky elements. `prefers-reduced-motion` turns all of it off (`useReducedMotion` for canvas). Route changes close the mobile menu and the status panel; focus is never left on `<body>`.

### Copy
- Plain, first person, short sentences, as a person writes: no slogans, taglines, jokes or filler. Never change a fact, number, date, name or claim. Never add contact details that are not already on the site.
- Visible text (and aria-labels, titles, metadata) uses only straight quotes and apostrophes. Banned: em dash, en dash, ellipsis character, curly quotes, and the symbols dagger, section sign, arrows, multiplication sign, approximately-equal, plus-minus, tilde and middle dot. The real minus sign U+2212 is allowed only as the sign of a number (`formatSigned`). Postbuild fails the build on a banned character.
- Ranges in words: "Jan to May 2026", "Oct 2024 to present", "2019 to 2023", "$6M to $13M" (`formatRange`). Approximations: "about 6.5M". Dates: "Dec 7, 2026" in meta, "April 9, 2025" in prose, "May 2028 (expected)".
- Work and tool blurbs: one sentence, a past-tense verb first, what it shows, at most one number with its status ("on the demo merger", "unseen"). Experience entries are short first-person lines ("At Smeal, I built ..."), not résumé bullets. List rows lead with the action; a question belongs only in a case page's lede. At most one invitation ("tell me", "email me") per page. Contact and "Open to" are stated plainly (NOW.openTo). No "question / ask / mistake" framing in headings, metadata or the hero (see `.claude/redesign/language/plan.md`, a local note).
- Terms: "buy and hold" (noun), "Résumé (PDF)", "Experience" (never "Record"), "case study", "holdout", "vs" without a period in labels, "points" not "pts", "email".

### Banned patterns
No all-caps, no letter-spacing on small text, no eyebrows above titles, no section numbers, no middle-dot joins (use commas), no "WORD: fragment" labels, no single-word italic/colour emphasis in headings, no arrows appended to labels, no cards, badges or inline shadows, no pills, no status dots, no coloured left borders, no green fills, no stat walls, no monospace, no brand marks, nothing below 13px. No "quiet" or "real" in visible copy. Sections are separated by space, not rules (the Home ledger and its accountant's paper, row lists, definition lists and the footer rule are the only ruled elements).

### Labels
Verb first, sentence case: "Download résumé (PDF)", "See my work", "Check my line", "Skip to the answer", "Open site", "Source code", "Copy email" -> "Copied" (the label is a polite live region; no toast), "Open the explorer", "Read the case study", "Go to note". The status line is the one control labelled by a statement, not a verb: its label is the line it opens.

### Code rules
- Server components by default; `"use client"` only on interactive leaves.
- CSP is `script-src 'self'`: no inline scripts (no `next/script` inline, no `dangerouslySetInnerHTML` scripts, no next-themes). The one exception is the Person `application/ld+json` data block in the layout, which is never executed. Inline `style` is fine. Theme is `public/theme.js` + `useTheme()` from `@/components/site/theme`.
- Styling lives in Tailwind classes in the components. `globals.css` holds only tokens, `@theme`, the `type-*`/`link`/`nav-link`/layout utilities, base element styles, the view-transition rules and print.
- The single focus style is global (2px `--ring` outline, 2px offset). Never add `outline-none`/`ring-*` focus styles to interactive elements. Programmatic focus targets (`tabindex="-1"` headings, `main`) show no ring.
- "Updated Month YYYY" comes from `process.env.SITE_UPDATED` (HEAD commit date, set in `next.config.ts`).
- Brand assets (favicon, apple-touch-icon, og.png) come from `node scripts/brand-assets.mjs`.
