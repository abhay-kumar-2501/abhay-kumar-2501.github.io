# abhay-kumar — personal site

Personal site for Abhay Kumar (Penn State, B.S. Finance and B.S. Economics), live at https://abhay-kumar.com.

Built with Next.js as a static export. Every push to `main` is built and deployed to GitHub Pages by
`.github/workflows/deploy.yml` (Settings → Pages → Source must be "GitHub Actions").

## Pages
| URL | Source |
|---|---|
| `/` | `src/app/page.tsx` (home, with "Make the call") |
| `/work` | `src/app/work/page.tsx` |
| `/work/sentiment` | `src/app/work/sentiment/page.tsx` (Reading the News) |
| `/work/agents` | `src/app/work/agents/page.tsx` (Agents at Market) |
| `/record` | `src/app/record/page.tsx` |
| `/about` | `src/app/about/page.tsx` |
| `/colophon` | `src/app/colophon/page.tsx` |

Conventions for anyone editing the code are in `AGENTS.md`. The root `*.html`, `work/*.html` and `assets/` are the
old static site, kept as the content source; they are not deployed.

## Run locally
```bash
npm install
npm run dev
```
Then open http://localhost:3000. `npm run build` writes the deployable site to `out/`; `npm run serve:out` serves it.

## Updating content
- Résumé: replace `public/resume.pdf`. The old link (`/assets/docs/Abhay_Kumar_Resume.pdf`) is copied from it at build time.
- Email, LinkedIn and the résumé label: `src/lib/site.ts`.
- Tools (names, links, live windows): `src/lib/tools.ts`.
