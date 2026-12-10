import { ExternalLink, TextLink } from "@/components/content/links";
import { cn } from "@/lib/utils";

import { FanGuides, FanMarks, HISTORY, MODEL } from "./fan-chrome";
import { FanPauseButton, MonteCarloStage } from "./monte-carlo-stage";

const money = (v: number) => `$${v.toFixed(2)}`;

/**
 * The Home hero's graphic: the latest 600 of 10,000 and more simulated runs of $1 in U.S. stocks over 20 years, each made of 20 calendar years of
 * history drawn at random (src/lib/montecarlo.ts), drawn as a fan of hairlines under the hero block, full container
 * width ($1 on the container's left edge, the density bar on its right edge). Over it, history's median and
 * percentile lines and seven marks; under it a one-line caption, the link to "How the fan works" and the source, and
 * a minimal Pause. The canvas, clock and store are client code (monte-carlo-stage.tsx, fan-store.ts, fan-view.ts);
 * the still frame under the canvas is in the HTML.
 */
export function MonteCarloFan({ className }: { className?: string }) {
  return (
    <figure className={cn(className)}>
      <p className="sr-only">
        A simulation of $1 invested in U.S. stocks for 20 years, repeated, each run made of 20 years of history drawn at
        random. In the middle run $1 ends near {money(MODEL.median)}. In 9 runs out of 10 it ends between{" "}
        {money(MODEL.p5)} and {money(MODEL.p95)}. In history&apos;s {HISTORY.count.toLocaleString("en-US")} 20-year
        stretches the middle result was {money(HISTORY.median)}.
      </p>
      <MonteCarloStage
        chrome={
          <>
            <FanGuides />
            <FanMarks />
          </>
        }
      />
      <figcaption className="mt-1 flex items-start gap-x-4 type-caption text-subtle">
        <span className="min-w-0 flex-1">
          The latest 600 of more than 10,000 runs of $1 in U.S. stocks for 20 years, built from historical years since 1871.{" "}
          <TextLink href="#fan" className="whitespace-nowrap">
            How this chart works
          </TextLink>{" "}
          <span className="whitespace-nowrap">
            <ExternalLink href="https://shillerdata.com/" tone="nav">
              Source: Robert Shiller
            </ExternalLink>
          </span>
        </span>
        <FanPauseButton className="-my-2 shrink-0" />
      </figcaption>
    </figure>
  );
}
