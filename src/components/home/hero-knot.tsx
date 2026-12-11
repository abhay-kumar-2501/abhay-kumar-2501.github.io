import { ExternalLink, TextLink } from "@/components/content/links";
import { RUNS } from "@/lib/montecarlo";
import { cn } from "@/lib/utils";

import { HISTORY } from "./fan-chrome";
import { KnotCanvas } from "./knot-canvas";

const LABEL = `A drawing of fine lines tied at one point in the middle, today. On the left, ${HISTORY.count.toLocaleString("en-US")} past 20-year stretches of U.S. stocks after inflation, since 1871, lined up to end today. On the right, ${RUNS.toLocaleString("en-US")} simulated next 20 years, built from the same history. One gold line joins one of the pasts that climbed the most to one of the futures near the top of the range.`;

/**
 * The Home hero's object, "the knot", under the intro and the fact table, as wide as the page up to 1680px, the knot (Today) on
 * the page's centre axis: every 20-year stretch of history converging on today from the left, simulated next 20
 * years opening to the right (src/lib/knot.ts, knot-view.ts). No axes, no figures. Under it three labels, the fine
 * print (one paragraph and a native "Read more" disclosure), then "Draw again". Hidden without JavaScript (the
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
                The left side uses Robert Shiller&apos;s data for U.S. stocks, with dividends reinvested and inflation
                taken out. Each 20-year stretch is scaled to end at the same point, so you see how differently 20 years
                can unfold, not when they happened.
              </p>
              <p>
                Each future on the right is built from blocks of past years picked at random, so it keeps the
                market&apos;s booms and crashes. The darker band holds the middle half of the outcomes and the lighter
                band the middle 80 percent; the shading on the left works the same way for the past stretches. The lines are picked at random, one from each slice of the range from near the lowest
                outcome to near the highest, so each visit draws a different set.
              </p>
              <p>The gold line is one past and one simulated future. Neither side is a forecast.</p>
              <p className="flex flex-wrap gap-x-6">
                <TextLink href="#fan">How the simulation works</TextLink>
                <ExternalLink href="https://shillerdata.com/" tone="nav">
                  Source: Robert Shiller
                </ExternalLink>
              </p>
            </div>
          </details>
        </figcaption>
      </KnotCanvas>
    </div>
  );
}
