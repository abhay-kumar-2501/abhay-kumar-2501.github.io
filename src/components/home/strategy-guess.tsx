import { holdoutRows } from "@/lib/sentiment";

import type { HoldoutRow } from "./guess-chart";
import { StrategyGuessClient } from "./strategy-guess-client";

/**
 * the strategy guess (see ./strategy-guess-client.tsx). A server component, so only the holdout rows the chart uses,
 * as [year, buy and hold, strategy] triples, and the two end figures reach the client, not the study's whole JSON.
 */
const ROWS: readonly HoldoutRow[] = holdoutRows.map((r) => [r.year, r.buyHold, r.strategy] as const);
const LAST = ROWS[ROWS.length - 1];
const END = { buyHold: LAST[1] - 1, strategy: LAST[2] - 1 } as const;

export function StrategyGuess() {
  return <StrategyGuessClient rows={ROWS} end={END} />;
}
