import { TextLink } from "@/components/content/links";
import { Portrait } from "@/components/content/portrait";
import { PROFILES, ProfileLink } from "@/components/site/contact";
import { ResumeButton } from "@/components/site/resume";
import { CASES } from "@/lib/site";
import { HeroKnot } from "./hero-knot";

/**
 * Home, all of it: the name, three short sentences (school, majors, class year; the kind of work he likes; then the
 * two research projects, linked to their case studies), the résumé button and LinkedIn and GitHub (their monochrome
 * marks before the word and no arrow, as in the footer), and `HeroKnot` (./hero-knot.tsx): every past 20-year
 * stretch converging from the left on Today, the page's centre axis, and simulated next 20 years opening to the
 * right, edge to edge across the window.
 * - From 1024px the knot is the whole first screen (the stage, `--stage-h`: the viewport under the 64px header,
 *   560px to 1400px) and the intro sits over it in the top-left, in the container. The intro's own box
 *   (`data-knot-clear`) is kept clear of the drawing by a soft-edged mask on the canvases, and Today sits below it.
 *   The intro is above the canvases (z-10), so its text and links stay selectable and clickable. With JavaScript
 *   off the knot is hidden and the stage keeps no height.
 * - Below 1024px the knot follows the intro, rising 40px under the action row: the links are kept clear by the same
 *   mask, so the knot's empty upper left sits beside them instead of leaving a gap.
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
          <p className="mt-6 max-w-lede type-lede">
            I&apos;m a finance and economics student at Penn State, class of 2028. I like work that ends in a number I
            can check. So far that&apos;s been a class project testing{" "}
            <TextLink href={CASES[0].href}>news sentiment against the S&amp;P 500</TextLink> and summer research at
            the Smeal College of Business on{" "}
            <TextLink href={CASES[1].href}>
              {/* Kept whole: on a phone it would otherwise break as "AI- / agent". */}
              an <span className="whitespace-nowrap">AI-agent</span> pricing simulation
            </TextLink>
            .
          </p>

          <div className="mt-8 flex flex-col gap-x-6 gap-y-2 sm:w-fit sm:flex-row sm:flex-wrap sm:items-center sm:gap-y-3 xl:w-max xl:flex-nowrap">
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

      <HeroKnot className="-mt-10 lg:mt-0" />
    </div>
  );
}
