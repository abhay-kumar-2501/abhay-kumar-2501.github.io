import { LastCommit } from "@/components/colophon/last-commit";
import { RequestTable } from "@/components/colophon/request-table";
import { DefinitionList } from "@/components/content/definition-list";
import { PageHeader } from "@/components/content/page-header";
import { Section } from "@/components/content/section";
import { EMAIL_HREF } from "@/lib/site";
import { pageMetadata, pageTitle } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: pageTitle("Colophon"),
  description:
    "How Abhay Kumar’s site is made: what it loads, how much it weighs, when it last changed, and the color and type behind it. Measured live in your browser.",
  ogDescription:
    "How this site is made: what it loads, how much it weighs, when it last changed, and the rules behind its color and type. Measured live.",
  path: "/colophon",
});

export default function Page() {
  return (
    <>
      <PageHeader
        title="How it’s made"
        lede="I ask where numbers come from, so here are this site’s. The figures and the table below are measured in your browser, on this visit."
      />

      <Section title="This visit" sub="What your browser just loaded">
        <RequestTable />
        <p className="mt-6 max-w-caption type-caption text-muted-foreground">
          Read from the browser’s Performance API, and kept up to date: links can fetch their pages early, so the list
          may grow while you read. Reload and the numbers move; a file already in your cache shows its stored size.
        </p>
      </Section>

      <Section title="Last change" sub="Straight from the repository">
        <LastCommit />
      </Section>

      <Section title="What it’s made of">
        <DefinitionList
          items={[
            {
              label: "Made of",
              value: (
                <>
                  Next.js 16 and React 19, written in TypeScript and styled with Tailwind CSS 4. Every page is built
                  to plain HTML ahead of time, and links move between pages in the browser. The interface pieces are
                  shadcn/ui components on Radix, restyled, with Phosphor icons; the line charts use Liveline.
                </>
              ),
            },
            { label: "Made with", value: "AI coding agents, working from my briefs." },
            {
              label: "Served by",
              value:
                "GitHub Pages, on abhay-kumar.com, built by a GitHub Actions workflow from the main branch. A strict Content-Security-Policy applies, with a hash for each page’s own scripts generated after the build.",
            },
            {
              label: "Third parties",
              value:
                "Not Google Fonts: the typeface comes from this site, so nothing is requested from Google. This page asks GitHub for the latest commit. Elsewhere on the site, only when you ask: the About page’s song previews (The Weeknd) come from Apple’s iTunes servers when you press play; the live tool windows on Home and Work load those tools from streamlit.app and vercel.app; and the Website and THON windows on the Record and About pages load thon.org or smeal.psu.edu. This site itself runs no analytics and no trackers.",
            },
            {
              label: "Kept in your browser",
              value:
                "Your theme choice, if you make one. Light is the default, dark is opt-in, and a small script from this site sets it before the page first paints.",
            },
          ]}
        />
      </Section>

      <Section title="Color and type" sub="One job per color, one typeface">
        <div className="max-w-measure space-y-4">
          <p>
            Each color does one job, so you can read a color like a label. Green is the only one that means “this
            responds to you”. Red is kept for negative numbers. The page itself is the pale buff-green of columnar
            ledger paper, and the ink is a near-black with the same tint.
          </p>
          <p>
            The typeface is Archivo, one variable family, set narrow for headings and regular for reading. Headings
            balance their lines and paragraphs avoid leaving one word alone on the last. Digits share one width, so
            columns line up.
          </p>
        </div>
      </Section>

      <Section title="Getting around" sub="Without a mouse, or on paper">
        <div className="max-w-measure space-y-4">
          <p>Every page can be used from the keyboard, and each one prints as a plain document.</p>
          <p>
            If something here is slow, broken or hard to use with the tools you rely on,{" "}
            <a className="link rounded-[2px]" href={`${EMAIL_HREF}?subject=Something%20on%20your%20site`}>
              tell me
            </a>
            . I’d like to know what I missed.
          </p>
        </div>
      </Section>
    </>
  );
}
