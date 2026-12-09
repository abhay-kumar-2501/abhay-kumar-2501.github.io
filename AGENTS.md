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

Personal site of a finance and economics student. It must read as formal and intentional: modest, factual copy, few sections, little motion. Light warm theme by default, dark opt-in.

### Colour (tokens in `src/app/globals.css`, both themes)
- shadcn names: `bg-background text-foreground`, `text-muted-foreground`, `bg-primary text-primary-foreground` (brand green: links, primary button, focus, slider), `bg-accent` (pale green hover wash, NOT the brand colour), `border-border` (decorative rules only), `border-input`.
- Site names: `text-subtle` (tertiary text), `border-strong` (every control outline and chart axis), `bg-raised` (floating layers, fields), `bg-sunken` (tracks, wells, table head), `bg-overlay`, `shadow-float` (the only shadow; floating layers only).
- Data: `--series-1..4`, `--data-negative`, `--data-neutral`, `--grid`, `--annotation` (plain hex, so canvas can use `getComputedStyle(document.documentElement).getPropertyValue("--series-2")`; redraw when `useTheme().theme` changes or on the window `ak:theme` event). Utilities: `text-data-negative`, `stroke-series-2`, `bg-grid` …
- Every text token passes 4.5:1 on background, raised, sunken and accent in both themes; `border-strong` passes 3:1. Re-check if you change a value.
- Tailwind's default palette, `text-xs…text-9xl`, `tracking-*` and `shadow-sm…` are removed on purpose; they do nothing. Never use `dark:`; tokens flip with `<html data-theme>`.

### Type (one family, Archivo; width via `font-stretch`)
Six sizes. `type-display` (home name only, 80/48px), `type-h1` (48/36px), `type-h2` (28/24px), `type-h3` = `type-h4` (21/19px: case titles, chapter subheads, figure titles, row titles), `type-body` (17/16px) and `type-lede` (21px, only directly under an h1), `type-small` (labels, buttons, nav, metadata) and `type-caption` (captions, footnotes, axis labels), both 14/13px. `type-figure` (52px) is for the case-study fact rows only; `type-figure-sm` for an inline figure. h1–h4 elements get their style by default. Never stack two `type-*`. `tabular` for figures, dates, tables. Measures: `max-w-measure` (66ch prose), `max-w-lede`, `max-w-caption`, `max-w-h1`, `max-w-h2`. Real minus sign U+2212 for negatives (`formatSigned`).

### Links and icons
- `link` (prose: green, underlined) and `nav-link` (nav and footer: muted, ink on hover, current page ink with a green rule). `TextLink` for internal links, `ExternalLink` for everything off-site.
- External links get the 14px `ArrowUpRight` after the label (ExternalLink does it) and a hidden "(opens in a new tab)". No other icon in running text.
- `AppWindow` appears only on "Try it here" (`TryToolButton`, `LiveButton icon`). The footer is text only. Brand marks only where the word alone is ambiguous, never in the footer.
- One primary button per page at most ("Download résumé (PDF)"). Phosphor, regular weight, `currentColor`; 20px in icon buttons, 16px with small text. Import from `@phosphor-icons/react/dist/ssr` in server components. Icon-only buttons need `aria-label` + tooltip. No text glyphs as icons (→ ↗ ↓ ✓ ▾).

### Layout
The root layout wraps `<main>` in `site-container` (1200px + 20/32/48px gutters). `site-grid` = 12 columns ≥768px (gap 16/24). Spacing scale is Tailwind's 4px steps; use only 1,2,3,4,6,8,12,16,24,32. Rhythm: `mt-section` (96/64px between sections), `pt-page-top`, figures `my-12`. Everything left-aligned; no centring. Every `[id]` lands 24px below the top of the viewport.

### Content primitives (`@/components/content`)
`PageHeader` (h1, lede, meta line with unbreakable date ranges; `back` for case pages; `display` on home), `Section` (h2; `sub` only for a fact, never a tagline), `ChapterLayout` + `ChapterWide` (case chapters with the holdout line), `Prose`, `MetaLine` (comma-joined), `PullLine` (quiet muted paragraph), `TextLink`, `ExternalLink`, `DefinitionList`, `FactRow`/`Figure`/`InlineFigure` (numbers share one top line; negatives red with a real minus), `FigureFrame` + `Legend` (title with `titleAs` for the heading level, Illustrative badge, legend, plot, "Fig. N." caption, source), `FootnoteRef` (client) + `FootnoteList` (the note number links back to the text), `RowList`/`Row` (bordered rows; `id`, `end`, `meta`, `actions`), `DataTable` (`rowHeader` column, `captionHidden`). Site pieces (`@/components/site`): `NextPage`, `CasePager`, `CopyEmailButton`, `TryToolButton`/`LiveButton` (live window); constants in `@/lib/site` (never retype URLs or the email). Metadata: `pageMetadata({ title: pageTitle("Record"), description, path, type })` (case studies pass `type: "article"`); titles read "Record – Abhay Kumar".

### UI primitives (`@/components/ui`, restyled shadcn)
Button (`primary` | `outline` | `ghost`; sizes `default`, `icon`, `icon-sm`), Dialog, Sheet, Popover, Tooltip (+ `IconTooltip`), `SegmentedControl`/ToggleGroup, Toggle/`ToggleChip`, Slider/`SliderField`, Select, Table (+ `TableSortButton`), `IllustrativeBadge`, Toaster (`toast.success(...)` from "sonner"). Nothing else: no Card, Tabs, Command, Carousel, HoverCard, NavigationMenu, Switch, Input.

### Charts
All charts and lines come from chart libraries: Liveline (`liveline`, canvas) for time-series lines that replay or stream, visx (`@visx/scale`, `shape`, `axis`, `group`, `grid`, `brush`, `curve`, `annotation`, `responsive`, `event`, `tooltip`) for everything else (bars, brushes, bands, annotations, static annotated lines). No hand-rolled geometry (`<path d>` maths, DOM or CSS bars). Colours from the data tokens; axes `border-strong`, gridlines `--grid`, labels `type-caption text-subtle`.

### Motion
One system. Page changes cross-fade `<main>` (React `<ViewTransition default="page-fade">` in the root layout, about 160ms); header and footer never move. The theme switch cross-fades once (`document.startViewTransition`). Dialogs, the mobile sheet, popovers, tooltips and selects fade only (120ms in, 100ms out), no travel. No autoplay, nothing on scroll, no entrance animations, no ticking clocks. `prefers-reduced-motion` turns all of it off (`useReducedMotion` for canvas). Route changes close the live window and the mobile menu; focus is never left on `<body>`.

### Copy
- No em dashes (—) anywhere a visitor sees or hears (text, titles, descriptions, aria-labels, iframe titles); postbuild fails the build on one. Use commas, colons, full stops or parentheses. Number and date ranges use an en dash (–).
- Natural, plain voice, as a person writes: no slogans, taglines, jokes or filler. Never change a fact, number, date, name or claim.

### Banned patterns
No all-caps, no letter-spacing on small text, no eyebrows above titles, no section numbers, no middle-dot joins (use commas), no "WORD: fragment" labels, no single-word italic/colour emphasis in headings, no arrows appended to labels, no cards or inline shadows, no pills, no monospace, nothing below 13px. Sections are separated by space, not rules.

### Labels
Verb first, sentence case: "Check my line", "Try it here", "Open site", "Copy email" → "Copied" + toast "Copied email address", "Request by email", "Open the explorer", "Reset zoom". Résumé: "Résumé (PDF)" for every text link, "Download résumé (PDF)" for the one button per page; always `RESUME_PATH` (`/resume.pdf`). Dates "Jan–May 2026", "Oct 2024 – present", "May 2028 (expected)".

### Code rules
- Server components by default; `"use client"` only on interactive leaves.
- CSP is `script-src 'self'`: no inline scripts (no `next/script` inline, no `dangerouslySetInnerHTML` scripts, no next-themes). The one exception is the Person `application/ld+json` data block in the layout, which is never executed. Inline `style` is fine. Theme is `public/theme.js` + `useTheme()` from `@/components/site/theme`.
- Styling lives in Tailwind classes in the components. `globals.css` holds only tokens, `@theme`, the `type-*`/`link`/`nav-link`/layout utilities, base element styles, the view-transition rules and print.
- The single focus style is global (2px `--ring` outline, 2px offset). Never add `outline-none`/`ring-*` focus styles to interactive elements. Programmatic focus targets (`tabindex="-1"` headings, `main`) show no ring.
- Brand assets (favicon, apple-touch-icon, og.png) come from `node scripts/brand-assets.mjs`.
