import { LastCommit } from "@/components/colophon/last-commit";
import { DefinitionList } from "@/components/content/definition-list";
import { PageHeader } from "@/components/content/page-header";
import { Section } from "@/components/content/section";
import { EMAIL_HREF } from "@/lib/site";
import { pageMetadata, pageTitle } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: pageTitle("Colophon"),
  description:
    "How Abhay Kumar's site is built, what it loads from other places, when it last changed, and the color and type behind it.",
  path: "/colophon",
});

export default function Page() {
  return (
    <>
      <PageHeader
        title="Colophon"
        lede="How this site is built and what it loads."
      />

      <Section title="When it last changed">
        <LastCommit />
      </Section>

      <Section title="What it is made of">
        <DefinitionList
          items={[
            {
              label: "Made of",
              value: (
                <>
                  Next.js 16 and React 19, written in TypeScript and styled with Tailwind CSS 4. Every page is built
                  to plain HTML ahead of time, and links move between pages in the browser. The interface pieces are
                  shadcn/ui components on Radix, restyled, with Phosphor icons; the charts are drawn with visx, and the replaying line chart in Fig. 1 of Reading the News uses Liveline.
                </>
              ),
            },
            { label: "Made with", value: "I wrote the briefs, and AI coding agents did the building." },
            {
              label: "Served by",
              value:
                "GitHub Pages, on abhay-kumar.com, built by a GitHub Actions workflow from the main branch. A strict Content-Security-Policy applies, with a hash for each page's own scripts generated after the build.",
            },
            {
              label: "Third parties",
              value:
                "The typefaces are served from this site, so nothing is requested from Google. This page asks GitHub for the latest commit. Other requests happen only when you ask: the song previews on About come from Apple's iTunes servers when you press play, and the live tool windows on Work and About load those tools from streamlit.app and vercel.app (the others are on this site). The site runs no analytics and no trackers.",
            },
            {
              label: "Kept in your browser",
              value:
                "Your theme choice, if you make one (light is the default, dark is opt-in; a small script from this site applies it before the page first paints). For this visit only: your Make the call answer and the latest-commit lookup on this page.",
            },
          ]}
        />
      </Section>

      <Section title="Color and type">
        <div className="max-w-measure space-y-4">
          <p>
            Green means you can act on it. Red is kept for negative numbers. The page is a neutral warm paper white,
            and the ink is a warm near-black. In dark mode the ground is a neutral near-black.
          </p>
          <p>
            The name, headings and reading text are set in Source Serif 4. Navigation, buttons, labels, captions and
            charts are set in Schibsted Grotesk. Both are self-hosted through next/font. Headings balance their lines
            and paragraphs avoid leaving one word alone on the last line.
          </p>
          <p>
            The Home page sits on faint accountant&apos;s columnar paper. The line pencilled on it is the S&amp;P 500
            from March 2019 to December 2023, the sentiment study&apos;s validation period, which ends where the holdout
            begins.
          </p>
        </div>
      </Section>

      <Section title="Getting around">
        <div className="max-w-measure space-y-4">
          <p>Every page can be used from the keyboard, and each one prints as a plain document.</p>
          <p>
            If something here is slow, broken or hard to use with the tools you rely on,{" "}
            <a className="link rounded-[2px]" href={`${EMAIL_HREF}?subject=Something%20on%20your%20site`}>
              tell me
            </a>
            . I&apos;d like to know what I missed.
          </p>
        </div>
      </Section>
    </>
  );
}
