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

The design plan is `.claude/redesign/design-plan.md`. `/kit` shows every token and component live (temporary; deleted before launch). Old files (root `*.html`, `work/*.html`, `assets/**`) are the content source of truth: read-only, port prose word for word.

### Colour (tokens in `src/app/globals.css`, both themes)
- shadcn names: `bg-background text-foreground`, `text-muted-foreground`, `bg-primary text-primary-foreground` (brand green: links, primary button, focus, slider), `bg-accent` (pale green hover wash, NOT the brand colour), `border-border` (decorative rules only), `border-input`.
- Site names: `text-subtle` (tertiary text), `border-strong` (every control outline and chart axis), `bg-raised` (floating layers, fields), `bg-sunken` (tracks, wells, table head), `bg-overlay`, `shadow-float` (the only shadow; floating layers only).
- Data: `--series-1..4`, `--data-negative`, `--data-neutral`, `--grid`, `--annotation` (plain hex, so canvas can use `getComputedStyle(document.documentElement).getPropertyValue("--series-2")`; redraw when `useTheme().theme` changes or on the window `ak:theme` event). Utilities: `text-data-negative`, `stroke-series-2`, `bg-grid` …
- Tailwind's default palette, `text-xs…text-9xl`, `tracking-*` and `shadow-sm…` are removed on purpose; they do nothing. Never use `dark:`; tokens flip with `<html data-theme>`.

### Type (one family, Archivo; width via `font-stretch`)
`type-display` (home name only), `type-h1`, `type-h2`, `type-h3`, `type-h4`, `type-lede`, `type-body`, `type-small` (labels, buttons, nav, metadata), `type-caption` (captions, footnotes, axis labels), `type-figure` (fact-row numbers), `type-figure-sm` (inline figure). h1–h4 elements get their style by default. Never stack two `type-*`. `tabular` for figures/dates/tables. Measures: `max-w-measure` (66ch prose), `max-w-lede`, `max-w-caption`, `max-w-h1`, `max-w-h2`. Links: `link` (prose), `nav-link` (nav/footer). Real minus sign U+2212 for negatives (`formatSigned`).

### Layout
The root layout wraps `<main>` in `site-container` (1200px + 20/32/48px gutters). `site-grid` = 12 columns ≥768px (gap 16/24). Spacing scale is Tailwind's 4px steps; use only 1,2,3,4,6,8,12,16,24,32. Rhythm: `mt-section` (96/64px between sections), `pt-page-top`, figures `my-12`. Everything left-aligned; no centring.

### Content primitives (`@/components/content`)
`PageHeader` (h1 + lede + meta line; `back` for case pages; `display` on home), `Section` (h2 + one-line sub), `ChapterLayout` + `ChapterWide` (case chapters with the holdout line), `Prose`, `MetaLine` (comma-joined), `PullLine`, `TextLink`, `ExternalLink` (new tab + ArrowUpRight + hidden "(opens in a new tab)"), `DefinitionList`, `FactRow`/`Figure`/`InlineFigure` (negatives red with a real minus), `FigureFrame` + `Legend` (title, Illustrative badge, legend, plot, "Fig. N." caption, source), `FootnoteRef` (client) + `FootnoteList` (plain anchors without JS), `RowList`/`Row` (bordered rows; titles h4 size), `DataTable`. Site pieces (`@/components/site`): `NextPage` (end-of-page "Next:" row), `CasePager`, `CopyEmailButton`, `Container`, `Grid`; constants in `@/lib/site` (never retype URLs or the email); titles via `pageTitle("Record")` → "Record – Abhay Kumar".

### UI primitives (`@/components/ui`, restyled shadcn)
Button (`primary` | `outline` | `ghost`; sizes `default`, `icon`, `icon-sm`), Dialog, Sheet, Popover, Tooltip (+ `IconTooltip`), `SegmentedControl`/ToggleGroup, Toggle/`ToggleChip`, Slider/`SliderField`, Select, Table (+ `TableSortButton`), `IllustrativeBadge`, Toaster (`toast.success(...)` from "sonner"), Input (read-only fields). Nothing else: no Card, Tabs, Command, Carousel, HoverCard, NavigationMenu, Switch.

### Icons
Phosphor, weight regular, `currentColor`. Sizes: 20px in icon buttons/body, 16px with small text, 14px for the external-link mark. Import from `@phosphor-icons/react/dist/ssr` in server components, `@phosphor-icons/react` in client components. Icon-only buttons need `aria-label` + tooltip. Brand marks (GithubLogo, LinkedinLogo) always next to their word. No text glyphs as icons (→ ↗ ↓ ✓ ▾).

### Banned patterns
No all-caps, no letter-spacing on small text, no eyebrows above titles, no section numbers, no middle-dot joins (use commas), no "WORD — fragment" labels, no single-word italic/colour emphasis in headings, no arrows appended to labels, no cards or inline shadows, no pills, no scroll reveals or entrance animations, no monospace, nothing below 13px. Sections are separated by space, not rules.

### Labels
Verb first, sentence case: "Check my line", "Try it here", "Open site", "Copy email" → "Copied" + toast "Copied email address", "Request by email", "Open the explorer", "Reset zoom". Résumé: "Résumé (PDF)" for every text link, "Download résumé (PDF)" for the one button per page; always `RESUME_PATH` (`/resume.pdf`). Dates "Jan–May 2026", "Oct 2024 – present", "May 2028 (expected)".

### Code rules
- Server components by default; `"use client"` only on interactive leaves.
- CSP is `script-src 'self'`: no inline scripts of any kind (no `next/script` inline, no `dangerouslySetInnerHTML` scripts, no next-themes). Inline `style` is fine. Theme is `public/theme.js` + `useTheme()` from `@/components/site/theme`.
- The single focus style is global (2px `--ring` outline, 2px offset). Never add `outline-none`/`ring-*` focus styles to interactive elements.
