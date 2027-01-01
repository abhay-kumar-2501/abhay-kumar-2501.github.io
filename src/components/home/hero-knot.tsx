import { TextLink } from "@/components/content/links";
import { RUNS } from "@/lib/montecarlo";
import { cn } from "@/lib/utils";

import { HISTORY } from "./fan-chrome";
import { KnotCanvas } from "./knot-canvas";

const LABEL = `A drawing of fine lines tied at one point in the middle, today. On the left, ${HISTORY.count.toLocaleString("en-US")} past 20-year stretches of U.S. stocks after inflation, since 1871, lined up to end today. On the right, ${RUNS.toLocaleString("en-US")} simulated next 20 years, built from the same history. One gold line joins one of the pasts that climbed the most to one of the futures near the top of the range.`;

/**
 * The Home hero's object, "the knot", edge to edge across the window (from 1024px the whole first screen, behind the
 * intro; below that under it), the knot (Today) on the page's centre axis: every 20-year stretch of history
 * converging on today from the left, simulated next 20 years opening to the right (src/lib/knot.ts, knot-view.ts).
 * No axes, no figures. Three labels along its bottom (from 1024px) or under it, then the fine
 * print (one paragraph, then a row with "Draw again" and a native "Read more" disclosure, "Read less" when open: what
 * each side shows, the bands, not a forecast, and a link to the simulation's own section on Work). Hidden without JavaScript (the
 * drawing is a canvas).
 */
export function HeroKnot({ className }: { className?: string }) {
  return (
    <div className={cn("[html:not(.js)_&]:hidden", className)}>
      <KnotCanvas
        label={LABEL}
        caption={
          <p>
            Every line on the left is a 20-year path U.S. stocks have already taken, and all of them meet at today.
            What comes next is open: on the right are some of the ways it could go, and some rise far.
          </p>
        }
        more={
          <details className="group">
            {/* "Read more" closed, "Read less" open: the [open] state in CSS, no script. */}
            <summary className="link inline-flex min-h-11 cursor-pointer list-none items-center font-semibold [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">Read more</span>
              <span className="hidden group-open:inline">Read less</span>
            </summary>
            <div className="space-y-3 pb-2">
              <p>
                Each line on the left is one 20-year period of the U.S. stock market since 1871, after inflation, placed
                so that it ends today. Each line on the right is made by a computer, which stitches years from that same
                history together in a new order. The shaded areas show where most paths fall: the darker one
                holds the middle half, the lighter one the middle 80 percent. Every visit draws a different set of
                lines. The gold line joins one past to one possible future. Neither side is a forecast.
              </p>
              <p>
                <TextLink href="/work#fan">How the simulation works</TextLink>
              </p>
            </div>
          </details>
        }
      />
    </div>
  );
}
