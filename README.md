# Abhay Kumar's personal site

Personal site for Abhay Kumar (Penn State, B.S. Finance and B.S. Economics), live at https://abhay-kumar.com.

Built with Next.js as a static export. Every push to `main`, and a scheduled rebuild on the first of each month, is built and deployed to GitHub Pages by
`.github/workflows/deploy.yml` (Settings, Pages, Source must be "GitHub Actions").

## Pages
| URL | Source |
|---|---|
| `/` | `src/app/page.tsx` (home) |
| `/work` | `src/app/work/page.tsx` (research, "Guess our strategy's result", personal projects, how the fan works) |
| `/work/sentiment` | `src/app/work/sentiment/page.tsx` (News Sentiment and the S&P 500) |
| `/work/agents` | `src/app/work/agents/page.tsx` (AI Agents in a Pricing Experiment) |
| `/work/veritas` | `src/app/work/veritas/page.tsx` (a worked example of one VERITAS check, which always loads) |
| `/experience` | `src/app/experience/page.tsx` (Experience) |
| `/about` | `src/app/about/page.tsx` |
| `/colophon` | `src/app/colophon/page.tsx` |
| `/veritas`, `/riverbank` | `src/components/work/tool-front-page.tsx` (short addresses for two projects hosted elsewhere; not linked from any page, noindex, not in the sitemap) |

Some addresses forward, such as the old `/record` to `/experience` and `/meridian` to `/meridian-site/`. `scripts/postbuild.mjs` (`REDIRECTS`) writes a redirect page for each, keeping any `#hash` (`public/record-redirect.js`, with a meta refresh when scripts are off).

Conventions for anyone editing the code are in `AGENTS.md`; the detail for each area is in `docs/conventions/`.

## Run locally
```bash
npm install
npm run dev
```
Then open http://localhost:3000. `npm run build` writes the deployable site to `out/` (and fails on a CSP problem
or a banned punctuation character in page output); `npm run serve:out` serves it. `npm run lint` and `npm run typecheck` run in CI on
every pull request.

## Updating content
- Résumé: replace `public/Abhay_Kumar_Resume.pdf`, then run `node scripts/pdf-meta.mjs` to set its title, author and
  language. The old links (`/resume.pdf` and `/assets/docs/Abhay_Kumar_Resume.pdf`) are copied from it at build time,
  as are `/assets/og.png` and `/assets/favicon.svg` for old link previews.
- Favicon, apple-touch-icon and share image: `node scripts/brand-assets.mjs` (see the comment at its top).
- Email, LinkedIn and the résumé label: `src/lib/site.ts`.
- Tools (names and site links): `src/lib/tools.ts`. Tie-Out and VERITAS run on Streamlit, which puts them to sleep when nobody uses them, so each
  needs a `fallback` page that always loads and comes first; the type check and the build fail without one.
- What I am doing now (courses, "Open to", the footer's "Open to opportunities" line): the `CURRENTLY` object in `src/lib/site.ts`. Update it about once a term and move `asOf` forward whenever any of it is checked; the build warns when it is more than 120 days old.
