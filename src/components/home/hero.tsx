import { TextLink } from "@/components/content/links";
import { Portrait } from "@/components/content/portrait";
import { PROFILES, ProfileLink } from "@/components/site/contact";
import { ResumeButton } from "@/components/site/resume";
import { HeroKnot } from "./hero-knot";

/**
 * Home, all of it: the name, the intro (school, majors, class year and the kind of work he likes; then the two things
 * he has tested and two links, "See what I found" to Work and "guess the result first" to the guess there), the résumé
 * button and LinkedIn and GitHub (their monochrome marks before the word and no arrow, as in the footer), and
 * `HeroKnot` (./hero-knot.tsx): every past 20-year stretch converging from the left on Today, the page's centre axis,
 * and simulated next 20 years opening to the right, edge to edge across the window.
 * - From 1024px the knot is the whole first screen (the stage, `--stage-h`: the viewport under the 64px header,
 *   560px to 1400px) and the intro sits over it in the top-left, in the container. Behind the name and paragraph
 *   the lines keep only a sixth of their ink (a soft mask); the résumé button and the links (`data-knot-solid`) are
 *   cut out of the strings; Today sits 48 to 52 percent down, below the action row's reach where it crosses the centre
 *   (from 1024px to 1280px the links sit under the button, so the row stays well left of Today). The intro is above the canvases (z-10), so
 *   its text and links stay selectable and clickable. With JavaScript off the knot is hidden and the stage keeps no
 *   height.
 * - Below 1024px the knot follows the intro, rising under the action row (40px on phones, 96px from 640px) with the
 *   same masks, so the knot's empty upper left sits beside the links instead of leaving a gap.
 * - With a photo (PORTRAIT.src, null by default) it sits beside the name below 1024px (96px on a phone, 112px from
 *   768px).
 */
export function Hero() {
  return (
    <div data-knot-stage className="relative [--stage-h:clamp(560px,calc(100dvh-4rem),1400px)]">
      <header className="relative z-10 pt-page-top lg:[html.js_&]:min-h-(--stage-h)">
        <div data-knot-clear className="lg:w-fit">
          <div className="flex items-end gap-4">
            <Portrait width={96} className="shrink-0 md:hidden" />
            <Portrait width={112} className="hidden shrink-0 md:block lg:hidden" />
            <h1 className="w-fit type-display">Abhay Kumar</h1>
          </div>
          {/* Balanced (not the lede's usual `pretty`), so no line ends short; "Penn State" and the links never split, and "or" stays with its link. */}
          <p className="mt-6 max-w-lede type-lede text-balance">
            I&apos;m a finance and economics student at Penn&nbsp;State, class of 2028, and I like work that ends in a number
            I can check. I&apos;ve tested whether the tone of the news can predict the next day&apos;s S&amp;P&nbsp;500, and
            what happens when AI agents set the prices. <TextLink href="/work" className="whitespace-nowrap">See what I found</TextLink>,{" "}
            <span className="whitespace-nowrap">
              or <TextLink href="/work#guess">guess the result first</TextLink>.
            </span>
          </p>

          <div data-knot-solid className="mt-8 flex flex-col gap-x-6 gap-y-2 sm:w-fit sm:flex-row sm:flex-wrap sm:items-center sm:gap-y-3 lg:flex-col lg:items-start xl:w-max xl:flex-row xl:flex-nowrap xl:items-center">
            <ResumeButton className="w-full sm:w-auto" />
            <p className="flex flex-wrap gap-x-6 type-small [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center sm:[&>a]:min-h-0">
              {/* Monochrome marks before the word, no arrow (currentColor, 16px, 6px gap), as in the footer. */}
              {PROFILES.map((p) => (
                <ProfileLink key={p.label} profile={p} />
              ))}
            </p>
          </div>
        </div>
      </header>

      <HeroKnot className="-mt-10 sm:-mt-24 lg:mt-0" />
    </div>
  );
}
