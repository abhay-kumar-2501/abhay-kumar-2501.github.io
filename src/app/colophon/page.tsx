import { ExternalLink, TextLink } from "@/components/content/links";
import { DefinitionList } from "@/components/content/definition-list";
import { PageHeader } from "@/components/content/page-header";
import { Section } from "@/components/content/section";
import { EMAIL_HREF } from "@/lib/site";
import { pageMetadata, pageTitle } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: pageTitle("Colophon"),
  description:
    "How Abhay Kumar's site is built, what it loads, and the color and type behind it.",
  path: "/colophon",
});

export default function Page() {
  return (
    <>
      <PageHeader
        title="Colophon"
        lede="How this site is built and what it loads."
      />

      <Section title="What it is made of">
        <DefinitionList
          items={[
            {
              label: "Code",
              value: (
                <>
                  Next.js 16 and React 19, written in TypeScript and styled with Tailwind CSS 4. Every page is built
                  to plain HTML ahead of time, and moving between pages does not reload the site. The interface pieces are
                  shadcn/ui components on Radix, restyled, with Phosphor icons; the charts are drawn with visx, and the replaying line chart in Fig.&nbsp;1 of News Sentiment and the S&P 500 uses Liveline.
                </>
              ),
            },
            { label: "How it was made", value: "I designed and wrote the site with AI coding tools." },
            {
              label: "Hosting",
              value:
                "GitHub Pages, on abhay-kumar.com, built by a GitHub Actions workflow from the main branch. A strict Content-Security-Policy applies, with a hash for each page's own scripts generated after the build.",
            },
            {
              label: "Third parties",
              value:
                "None. The typefaces are served from this site, so nothing is requested from Google, and the pages make no requests to other servers. The tools are on their own sites, reached by ordinary links. The site runs no analytics and no trackers.",
            },
            {
              label: "Kept in your browser",
              value:
                "Your theme choice, if you make one (light is the default and dark is your choice; a small script from this site applies it before the page appears). For this visit only: the line you drew in Guess our strategy's result on Home.",
            },
          ]}
        />
      </Section>

      <Section title="Color and type">
        <div className="max-w-measure space-y-4">
          <p>
            Green means you can act on it. Red is kept for negative numbers. The page is ivory paper with navy-black ink. In dark mode the page is navy-black and the ink is ivory.
          </p>
          <p>
            The name, page titles and section headings are set in Baskervville. Smaller headings and reading text are
            set in Source Serif 4. Navigation, buttons, labels, captions and
            charts are set in Schibsted Grotesk. All three are self-hosted through next/font. Headings split their lines to even lengths,
            and paragraphs avoid leaving one word alone on the last line.
          </p>
          <p>
            Under the Home page&apos;s opening is a simulation: each line follows $1 in U.S. stocks for 20 years, made by
            drawing historical calendar years since 1871 at random, after inflation and with dividends reinvested, from Robert
            Shiller&apos;s data. The lines are drawn on a canvas with d3 and visx, and the draws come from pure-rand.{" "}
            <TextLink href="/#fan">How the fan works</TextLink> explains it and checks it against history.
          </p>
          <p>
            The candles in the Contact section are Real Madrid&apos;s league matches since 2012, one per match, priced in
            their goal difference over the last 10 matches. The scores come from{" "}
            <ExternalLink href="https://github.com/openfootball/football.json">openfootball</ExternalLink>, which is
            in the public domain. The site rebuilds every hour, but a match appears only once openfootball has published it.
          </p>
        </div>
      </Section>

      <Section title="Printing and accessibility">
        <div className="max-w-measure space-y-4">
          <p>Each page prints as a plain document.</p>
          <p>
            If something here is slow, broken or hard to use with the tools you rely on,{" "}
            <a className="link rounded-[2px]" href={`${EMAIL_HREF}?subject=Something%20on%20your%20site`}>
              tell me
            </a>
            .
          </p>
        </div>
      </Section>
    </>
  );
}
