# Components

The props and behaviour of the content, site and UI primitives, the `CURRENTLY` object, the shared constants and formatters, and page metadata.

It governs `src/components/content/*`, `src/components/site/contact.tsx`, `copy-email.tsx`, `page-end.tsx` and `resume.tsx`, `src/components/ui/*`, `src/lib/site.ts`, `src/lib/format.ts`, `src/lib/sentiment-format.ts` and `src/lib/metadata.ts`. Import each component from its own file; there are no barrel files.

## Content primitives (`src/components/content/`)
- `PageHeader` (`page-header.tsx`): the h1, the lede and a meta line whose date ranges do not break. `back` adds the "Back to Work" link on case pages; `display` sets the name in `type-display` on Home.
- `Section` (`section.tsx`): a section with an h2. Use `sub` only for a fact, not a tagline.
- `Portrait` (`portrait.tsx`): the owner's photo from `PORTRAIT` in `@/lib/site`, 4:5. It renders nothing while `src` is null.
- `ChapterLayout` and `ChapterWide` (`chapter.tsx`): case-study chapters, a rail with the h2 and a body. From 1024px a chapter rule (one 1px `border-strong` vertical rule in the gap before column 5) runs between them. `ChapterWide` lets a figure run to column 12.
- `Prose`, `MetaLine` (comma-joined), `MutedParagraph` (a muted paragraph) and `keepRangesTogether` (`prose.tsx`).
- `TextLink` and `ExternalLink` (`links.tsx`). `tone="prose"` (default) is the green underlined `link`; `tone="nav"` is the muted `nav-link` style, used for an organisation's name on Experience.
- `DefinitionList` (`definition-list.tsx`): 9rem labels, row rules, no double rule.
- Its head rule uses `--rule-head-width` (2px) and `--rule-head-color` (a literal ink value in each theme): set `--rule-color`/`--rule-width` from them on the list, and reset `--rule-width:1px` on the rows, which are hairlines.
- Open-ended rules use `rule-t`/`rule-b` from globals.css, driven by `--rule-color`, `--rule-style`, `--rule-width` and `--rule-fade`.
- `FigureFrame` and `Legend` (`figure-frame.tsx`): the title (its element set by `titleAs`), the legend left under the title, the plot, a "Fig. N." caption, and the source in `text-subtle`.
- `FootnoteRef` (`footnote-ref.tsx`, a client component) and `FootnoteList` (`footnote-list.tsx`).
- `RowList`, `Row` and `TitleWithYear` (`rows.tsx`), described below.

## `Row`
- Ruled rows: a reading column and, from 1024px, a facts column (columns 8 to 12; 9 to 12 from 1280px), with `end` in ink and `meta` under it.
- `href` links the title and adds a "Read the case study" link; `hrefLabel` changes that label.
- `byline` sets a citation-style line under the title at every width (the research rows: the authors, or his role).
- `metaUnderText` keeps `meta` under the text even when `end` is set. The research rows put the dates in `end` and the setting in `meta` in the facts column, and the methods line under the summary.
- Also: `id`, `actions`, `aside`.
- `TitleWithYear` is a list title followed by its year, separated by a real space, small, muted, tabular. It is used for the tools on Work; the year is `year` in `@/lib/tools`.

## Site pieces (`src/components/site/`)
- `NextPage` and `CasePager` (`page-end.tsx`): the end-of-page "Next:" row and the case-study pager.
- `ContactLinks` (`contact.tsx`): About's Contact. The address as a large link with Copy email, then LinkedIn and GitHub with their logos. No Résumé link there: the header and footer carry it. The page writes its own sentence above it.
- `PROFILES` and `ProfileLink` (`contact.tsx`) are the one source for the LinkedIn and GitHub links on Home, in the footer and in Contact.
- `CopyEmailButton` (`copy-email.tsx`).
- `ResumeLink` and `ResumeButton` (`resume.tsx`; see Links and icons in AGENTS.md).

## UI primitives (`src/components/ui/`, restyled shadcn)
- `Button` (`button.tsx`): variants `primary`, `outline`, `ghost`; sizes `default` (44px), `icon`, `icon-sm`; labels at weight 600.
- `Popover` (`popover.tsx`): footnotes and the phone menu card. Pass `fade={false}` when the caller brings its own motion.
- Tooltip (`tooltip.tsx`, with `IconTooltip` and `TooltipProvider`; the provider lives in the root layout).
- `SegmentedControl` (`toggle-group.tsx`), `ToggleChip` (`toggle.tsx`), `SliderField` (`slider.tsx`).
- The nav pills are fully round, the inner chip too; every other radius is in Colour in AGENTS.md.

## `CURRENTLY` (`src/lib/site.ts`)
- What he is doing now lives only here: `statusLine`, `asOf`, `term`, `studying`, optional `workingOn`, `openTo`.
- The footer shows `CURRENTLY.statusLine` and carries `data-now-as-of` for postbuild.
- About's Currently shows the as-of date (`CURRENTLY.asOf`) and the rows, among them "Open to" (`CURRENTLY.openTo`); it uses `term` as the label for the course list.
- Move `asOf` forward whenever any of it is checked. Postbuild warns when it is more than 120 days old.

## Constants (`src/lib/site.ts`)
- URLs, the email, `RESUME_PATH`, `RESUME_FILENAME`, `PORTRAIT`, `PAGES`, `CASES`, `NAV_ITEMS`, `SITE_UPDATED_LABEL` and `CURRENTLY` live here. Import them; do not retype them.

## Formatters
- `formatRange(start, end)` and the month names (`MONTHS`, `MONTHS_LONG`) in `@/lib/format`.
- Numbers through `formatSigned`, `formatPercent`, `formatPoints`, `decimalsFor` and `monthLabel` in `@/lib/sentiment-format`. Do not keep a local copy.

## Metadata (`src/lib/metadata.ts`)
- `pageMetadata({ title: pageTitle("Experience"), description, path, type })`; case studies pass `type: "article"`.
- Titles read "Experience | Abhay Kumar"; Home is "Abhay Kumar".
