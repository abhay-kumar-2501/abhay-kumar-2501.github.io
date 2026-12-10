import { ExternalLink } from "@/components/content/links";
import { MATCH_CANDLES } from "@/lib/match-candles";

import { BackgroundCandlesLayer } from "./background-candles-live";

/**
 * The background candles' line under Home's Contact links, with the rule behind a native disclosure and the Pause
 * button, plus the candle band itself (absolutely placed at the bottom of the Contact section, see
 * background-candles-live.tsx). The data is credited in the rule and in the Colophon.
 */
export function BackgroundCandles() {
  return (
    <div className="mt-8 flex max-w-[38rem] flex-wrap items-baseline gap-x-2 type-caption text-subtle">
      <span>The candles behind this section are Real Madrid&apos;s league matches.</span>
      <details className="open:order-last open:basis-full">
        <summary className="link w-fit cursor-pointer list-none rounded-[2px] [&::-webkit-details-marker]:hidden">
          Show the rule
        </summary>
        <p className="mt-2">
          Each candle is one Real Madrid league match since 2012. It opens at the team&apos;s goal difference for the
          season before kickoff and closes at full time, so a win is green and a loss is red. The wicks show the best
          and worst score at half time and full time. Data from{" "}
          <ExternalLink href="https://github.com/openfootball/football.json">
            openfootball
          </ExternalLink>
          , updated every hour.
        </p>
      </details>
      <BackgroundCandlesLayer items={MATCH_CANDLES} />
    </div>
  );
}
