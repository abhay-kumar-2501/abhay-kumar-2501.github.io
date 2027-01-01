# Pages and copy

Each page's structure and section ids, the writing formulas for case-study summaries, tool sentences and Experience entries, the guess, the VERITAS worked example, the tools' short addresses, apps that sleep, and the complete list of control labels.

It governs `src/app/**/page.tsx`, `src/components/work/*`, `src/components/experience/*`, `src/components/home/strategy-guess*.tsx`, `src/components/home/moved-sections.tsx` and `src/lib/tools.ts`. The general copy rules (voice, banned characters, formats, terms) are in AGENTS.md.

## Home intro
- The page elements are taken from the student examples, set in this site's type.
- The intro says who he is, the hook (work that ends in a number he can check), the two things he has tested, and two links: "See what I found" to Work and "guess the result first" to `/work#guess`.
- No credentials line and no "open to" line: the footer carries it.
- Old Home anchors (`/#fan`, `/#contact` and the other ids that moved) are sent on to their new page by `MovedSections` (`src/components/home/moved-sections.tsx`).
- The rest of Home's layout is in `home-knot.md`.

## Work
- In order: Research (`case-studies`), Guess our strategy's result (`guess`, right after the study it is about), Personal projects (`tools`, all seven; "seven personal projects" in the lede links to it), How the fan works (`fan`), then Next: Experience.
- Research keeps the id `case-studies` for old links and sets the two case studies like citations (`byline` on `Row`).

## The guess
- Work's "Guess our strategy's result" (id `guess`, `src/components/home/strategy-guess*.tsx`) asks the visitor to draw where the strategy finished on the holdout.
- It holds back the sentiment row's figures until the visitor checks a line or skips (`AnswerGate`), and stores progress in sessionStorage, for the tab only.

## About
- In order: the lede (grew up in India, came to Penn State); Background (`background`: why Penn State, then the two colleges); Why finance (`markets`); At work (`dining`); Interests (`outside-class`); What's next (`next`); Currently (`now`); Contact (`contact`).
- Interests is a `DefinitionList` in the résumé's order and naming (Aviation, The Weeknd, Chipotle, Soccer), each value one short `max-w-measure` paragraph. The Soccer paragraph keeps the sentence the owner asked for: "I play center midfield for fun and follow Real Madrid." (Real Madrid is a name). No marquee.
- Currently uses `CURRENTLY.term` as the label for the course list (see `components.md`).
- Contact is About's last section: one plain sentence, then `ContactLinks`.

## Experience
- Groups, ids kept: Education (`edu-h`, one line: degrees, university, expected graduation, GPA); Research (`time-h`: role, organisation, dates and "Read the case study", no summary); Employment (`jobs`: Senior Student Manager, LEAP Mentor); Campus involvement (`involvement`).
- Each entry is one sentence: a short first-person line ("At LEAP, I mentored ..."), not a résumé bullet.
- The page closes with "The full details are in my résumé." and the résumé button (`notes-h`, once Skills).
- No timeline, honors, coursework or skills there: the résumé has them.
- An organisation named in an entry links to its site through a quiet `ExternalLink` (`tone="nav"`) on the org name only.

## Case studies
- Summaries (`src/components/work/content.ts`) lead with the action ("We tested ...", "I rebuilt ..."), with at most one number and its status ("unseen").
- A question belongs only in a case page's lede.
- Case pages link back with "Back to Work" (`back` on `PageHeader`).

## Tool sentences (`sentence` in `src/lib/tools.ts`)
- One complete present-tense sentence on what the tool does: "It" plus a verb. The tool's name is not the first word, since the sentence sits under the name.
- No superlatives ("the only", "best", "first"); at most one number with its status ("on a demo merger").
- Work adds one `detail` line.
- Each tool shows its `year` beside its name: the year its repository was created (all 2026).

## The VERITAS worked example (`/work/veritas`)
- `PAGES.veritas`, linked only from the VERITAS row: a worked example of one VERITAS check.
- Illustrative figures for a fictional company, one table, one slider (`src/components/work/receivables-example.tsx`); then what it doesn't prove, the other checks, the method, the live app and the source.
- The rule is A1 in VERITAS's `docs/METHODOLOGY.md`; change the two together.
- It is complete with the app asleep or gone, without JavaScript, and in print.
- It is not a case study: no pager, no "Go to a section", no Next row.
- Its title is a question on purpose, the one exception to questions only in a case page's lede.
- A warning is a reason to ask, not an accusation: no real company and no score.

## Short addresses
- `/veritas` and `/riverbank` (`src/components/work/tool-front-page.tsx`) are short addresses for the two tools hosted elsewhere: the name, the registry sentence, a line saying it is a personal project, Work's detail line and `ToolLinks`, nothing typed twice.
- No page links to them. They are noindex, outside `PAGES` and the sitemap, and listed in `FRONT_ROUTES` in postbuild.
- They never say an app is waking: only the visitor's press on the host's page does that.
- `/meridian` forwards to `/meridian-site/` (`REDIRECTS` in postbuild).
- `/blue-sky-alibi` forwards to `blue-sky-alibi.pages.dev` and carries that project's share tags; `/approach-atlas` forwards to `approach-atlas.pages.dev`, unlisted (no page or sitemap links to it). The other tools' addresses are their own repositories' Pages sites.

## Apps that sleep, in full
- Tie-Out and VERITAS run on `*.streamlit.app`, which puts an unused app to sleep until a visitor presses a button.
- The registry type in `src/lib/tools.ts` makes `fallback` required for a sleeping URL: a page that always loads (Tie-Out's overview, `/work/veritas`).
- Link order for a sleeping app: the fallback ("See how it works", "See a worked example"), "Open the live app", "Source code", then `WAKE_NOTE` (the one constant, in `@/lib/tools`) under them.
- Link order for an always-up tool: "Open site", then "Source code".
- `ToolLinks` (`src/components/work/tool-links.tsx`) builds both orders; it is the only place tool links are rendered.
- Postbuild fails the build if a sleeping app is the first link of its tool, has no wake note beside it (`data-wake-note`), or is linked outside `ToolLinks` (`data-tool-links`) on any page.
- Do not ping an app to keep it awake or probe it from the visitor's browser: the colophon promises no outside requests and the CSP blocks them.
- A new host goes in `AlwaysUpUrl` only if it answers at once.

## Every label
Verb first, sentence case. A state change is written "becomes".
- "Download résumé (PDF)"
- "See my work"
- "Check my line"
- "Skip to the answer"
- "Open site"
- "See how it works"
- "See a worked example"
- "Open the live app"
- "Source code"
- "Read the method"
- "Copy email", which becomes "Copied" (the label is a polite live region; no toast)
- "Open the explorer"
- "Read the case study"
- "Go to note"
- "Go to a section"
- "How the simulation works"
- "Read more", which becomes "Read less"
- "Draw again"
- "Finish the simulation"
- "Simulate again"
- "Stop following"
- The phone menu pill is the one control labelled by a noun: the current page's name (its accessible name adds ", menu").
- The theme switch in the menu card reads "Switch to dark theme" or "Switch to light theme".
