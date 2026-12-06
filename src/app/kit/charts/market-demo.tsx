"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowCounterClockwise, Pause, Play } from "@phosphor-icons/react";

import { LivePriceChart, type MarketRound } from "@/components/agents/live-price-chart";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/toggle-group";

/**
 * Kit-only demo driver for LivePriceChart: a small copy of the old playground's toy rules (assets/js/agents.js),
 * seeded so Reset replays the same rounds. The real simulation is ported separately and feeds the same props.
 * Illustrative: not experiment data.
 */

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(rnd: () => number) {
  let u = 0;
  let v = 0;
  while (!u) u = rnd();
  while (!v) v = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const SEED = 20260;
const GAP = 0.6;
const DEPTHS = [0, 0, 1, 1]; // A1, A2 clear; A3, A4 in the fog
const ROUND_MS = 1700;

export function MarketDemo() {
  const rnd = useRef(mulberry32(SEED));
  const [rounds, setRounds] = useState<MarketRound[]>([{ round: 0, price: 100, hiddenValue: 100, rules: "v1" }]);
  const [auto, setAuto] = useState(false);
  const [rules, setRules] = useState<"v1" | "v2">("v1");
  const [resetKey, setResetKey] = useState(0);

  const runRound = useCallback(() => {
    setRounds((hist) => {
      const r = rnd.current;
      const prev = hist[hist.length - 1];
      const v = prev.hiddenValue + gauss(r) * 0.9 + (r() < 0.08 ? gauss(r) * 3 : 0);
      const offers = DEPTHS.map((d) => {
        const gd = GAP * d;
        return (1 - gd) * v + gd * prev.price + gauss(r) * (0.45 + 2.6 * gd);
      });
      let p: number;
      if (rules === "v1") p = offers.reduce((a, b) => a + b, 0) / offers.length;
      else {
        const s = [...offers].sort((a, b) => a - b);
        p = Math.min(prev.price + 1.5, Math.max(prev.price - 1.5, (s[1] + s[2]) / 2));
      }
      return [...hist, { round: prev.round + 1, price: p, hiddenValue: v, rules }];
    });
  }, [rules]);

  useEffect(() => {
    if (!auto) return;
    const id = setInterval(runRound, ROUND_MS);
    return () => clearInterval(id);
  }, [auto, runRound]);

  const reset = () => {
    rnd.current = mulberry32(SEED);
    setAuto(false);
    setRounds([{ round: 0, price: 100, hiddenValue: 100, rules }]);
    setResetKey((k) => k + 1);
  };

  return (
    <div className="flex flex-col gap-3">
      <LivePriceChart rounds={rounds} playing={auto} resetKey={resetKey} roundSeconds={ROUND_MS / 1000} />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          onClick={() => {
            setAuto(false);
            runRound();
          }}
        >
          Run round
        </Button>
        <Button variant="outline" onClick={() => setAuto((a) => !a)} aria-pressed={auto}>
          {auto ? <Pause aria-hidden /> : <Play aria-hidden />}
          {auto ? "Pause" : "Auto-play"}
        </Button>
        <Button variant="outline" onClick={reset}>
          <ArrowCounterClockwise aria-hidden />
          Reset
        </Button>
        <SegmentedControl
          aria-label="Rules version"
          value={rules}
          onValueChange={setRules}
          options={[
            { value: "v1", label: "Rules v1" },
            { value: "v2", label: "Rules v2" },
          ]}
        />
      </div>
    </div>
  );
}
