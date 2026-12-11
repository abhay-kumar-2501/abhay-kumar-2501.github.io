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
 * print (one paragraph and a native "Read more" disclosure: the bands, how the lines are picked, not a forecast, and a
 * link to the simulation's own section on Work), then "Draw again". Hidden without JavaScript (the
 * drawing is a canvas).
 */
export function HeroKnot({ className }: { className?: string }) {
  return (
    <div className={cn("[html:not(.js)_&]:hidden", className)}>
      <KnotCanvas label={LABEL}>
        <figcaption className="mt-6 max-w-measure type-small text-muted-foreground">
          <p>
            On the left are 20-year stretches of U.S. stocks after inflation, every one since 1871, lined up so they
            all end today. On the right are possible next 20 years, each stitched together from those same years. The
            gold line joins one of the pasts that climbed the most to one of the futures near the top of the range.
          </p>
          <details className="mt-1">
            <summary className="link inline-flex min-h-11 cursor-pointer list-none items-center font-semibold [&::-webkit-details-marker]:hidden">
              Read more
            </summary>
            <div className="space-y-3 pb-2">
              <p>
                The darker band holds the middle half of the outcomes and the lighter band the middle 80 percent; the
                shading on the left works the same way for the past stretches. The lines are picked at random, one from
                each slice of the range from near the lowest outcome to near the highest, so each visit draws a
                different set.
              </p>
              <p>The gold line is one past and one simulated future. Neither side is a forecast.</p>
              <p>
                <TextLink href="/work#fan">How the simulation works</TextLink>
              </p>
            </div>
          </details>
        </figcaption>
      </KnotCanvas>
    </div>
  );
}
