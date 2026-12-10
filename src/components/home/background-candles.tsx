import { keyState } from "@/lib/keyed-candles";

import { BackgroundCandlesLayer } from "./background-candles-live";

/**
 * The background candles' line under Home's Contact links, with the rule behind a native disclosure and the Pause
 * button, plus the candle layer itself (absolutely placed in the Contact section, see background-candles-live.tsx).
 * The generator's state is the SHA-256 of the key, computed here at build with Web Crypto, so the client needs no
 * hashing.
 */
export async function BackgroundCandles() {
  const { state } = await keyState();
  return (
    <div className="mt-8 flex max-w-measure flex-wrap items-baseline gap-x-2 type-caption text-subtle">
      <span>The candles behind this section look random. They follow a rule.</span>
      <details className="open:basis-full">
        <summary className="link w-fit cursor-pointer list-none rounded-[2px] [&::-webkit-details-marker]:hidden">
          Show the rule
        </summary>
        <p className="mt-2">
          Each candle is one real year of the U.S. stock market since 1871: where it opened, its high, its low and
          where it closed, after inflation. Green means the year ended higher and red lower. The order comes from one
          sentence, &quot;Abhay Kumar, Penn State, finance and economics, May 2028&quot;. The sentence is turned into a
          number (SHA-256) that starts a generator (xoroshiro128+), and the generator picks the years. Anyone who runs
          the same steps gets the same candles in the same order.
        </p>
      </details>
      <BackgroundCandlesLayer state={state} />
    </div>
  );
}
