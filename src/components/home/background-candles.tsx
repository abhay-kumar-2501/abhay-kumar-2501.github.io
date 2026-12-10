import { ExternalLink } from "@/components/content/links";
import { MATCH_CANDLES } from "@/lib/match-candles";

import { BackgroundCandlesLayer } from "./background-candles-live";

/**
 * The background candles' line under Home's Contact links, with the rule behind a native disclosure and the Pause
 * button, plus the candle band itself (absolutely placed in the Contact section: beside the text from 1024px, under
 * it below that; see background-candles-live.tsx). The data is credited in the rule and in the Colophon.
 */
export function BackgroundCandles() {
  return (
    <div className="mt-8 flex max-w-[42rem] lg:max-w-[calc((100%-264px)*7/12+144px)] flex-wrap items-baseline gap-x-2 type-caption text-subtle">
      <span>The candles behind this section are Real Madrid&apos;s league matches.</span>
      <details className="open:order-last open:basis-full">
        <summary className="link w-fit cursor-pointer list-none rounded-[2px] [&::-webkit-details-marker]:hidden">
          Show the rule
        </summary>
        <p className="mt-2 max-w-measure">
          Each candle is one Real Madrid league match since 2012. The price is the team&apos;s goal difference over its
          last 10 league matches: it opens before kickoff and closes at full time, so green means their form improved.
          The wicks show the score line at half time. Data from{" "}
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
