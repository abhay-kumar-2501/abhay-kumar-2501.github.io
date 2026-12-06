"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowCounterClockwise, Pause, Play } from "@phosphor-icons/react";

import { LivePriceChart, type MarketRound } from "@/components/agents/live-price-chart";
import { IllustrativeBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SliderField } from "@/components/ui/slider";
import { SegmentedControl } from "@/components/ui/toggle-group";

/**
 * The Agents "market playground": the old page's toy market (assets/js/agents.js), same dynamics and seed.
 * Four agents, one price. A1 and A2 start clear of the fog, A3 and A4 in it; agents in the fog anchor on the last
 * price instead of the hidden value. The old draggable canvas of agents becomes one Clear / In fog switch per
 * agent (plan: no set pieces); the gap slider, rules versions, Run round, Auto-play and Reset are kept.
 * The chart is Liveline (LivePriceChart). Illustrative arithmetic, not the research code.
 */

type Rules = "v1" | "v2";
type Round = MarketRound & { offers: number[] };

const SEED = 20260;
const ROUND_MS = 1700;
const RULE_TEXT: Record<Rules, string> = {
  v1: "v1: price is the average of all offers.",
  v2: "v2: price clears at the median offer, within a ±1.5 band of the last price.",
};
const AGENTS = ["A1", "A2", "A3", "A4"] as const;
const START_FOG = [false, false, true, true];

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

const START: Round = { round: 0, price: 100, hiddenValue: 100, rules: "v1", offers: [100, 100, 100, 100] };

export function Playground() {
  const rnd = useRef(mulberry32(SEED));
  const hist = useRef<Round[]>([START]);
  const [rounds, setRounds] = useState<Round[]>([START]);
  const [auto, setAuto] = useState(false);
  const [rules, setRules] = useState<Rules>("v1");
  const [gap, setGap] = useState(60);
  const [fog, setFog] = useState<boolean[]>(START_FOG);
  const [resetKey, setResetKey] = useState(0);
  const [live, setLive] = useState("");

  // Latest settings for the step, read through a ref so Auto-play's interval never runs stale rules.
  const settings = useRef({ rules, gap, fog });
  useEffect(() => {
    settings.current = { rules, gap, fog };
  }, [rules, gap, fog]);

  const runRound = useCallback(() => {
    const r = rnd.current;
    const { rules: rv, gap: gv, fog: fv } = settings.current;
    const prev = hist.current[hist.current.length - 1];
    const g = gv / 100;
    // Hidden value: a random walk with rare jumps.
    const v = prev.hiddenValue + gauss(r) * 0.9 + (r() < 0.08 ? gauss(r) * 3 : 0);
    const offers = fv.map((inFog) => {
      const gi = inFog ? g : 0;
      const belief = (1 - gi) * v + gi * prev.price; // in the fog: anchor on the last price
      return belief + gauss(r) * (0.45 + 2.6 * gi);
    });
    let p: number;
    if (rv === "v1") p = offers.reduce((a, b) => a + b, 0) / offers.length;
    else {
      const s = [...offers].sort((a, b) => a - b);
      p = Math.min(prev.price + 1.5, Math.max(prev.price - 1.5, (s[1] + s[2]) / 2));
    }
    const next: Round = { round: prev.round + 1, price: p, hiddenValue: v, rules: rv, offers };
    hist.current = [...hist.current, next];
    setRounds(hist.current);
    setLive(`Round ${next.round}: toy price ${p.toFixed(2)}, hidden value ${v.toFixed(2)}.`);
  }, []);

  useEffect(() => {
    if (!auto) return;
    const id = setInterval(runRound, ROUND_MS);
    return () => clearInterval(id);
  }, [auto, runRound]);

  const reset = () => {
    rnd.current = mulberry32(SEED);
    hist.current = [{ ...START, rules }];
    setAuto(false);
    setFog(START_FOG);
    setRounds(hist.current);
    setResetKey((k) => k + 1);
    setLive("The market is back at round 0.");
  };

  const clear = AGENTS.filter((_, i) => !fog[i]);
  const inFog = AGENTS.filter((_, i) => fog[i]);

  return (
    <figure id="ag-play" className="my-12 scroll-mt-24">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h3 className="type-h3">Four agents, one price</h3>
        <IllustrativeBadge />
      </header>


      <LivePriceChart
        className="mt-6"
        rounds={rounds}
        playing={auto}
        resetKey={resetKey}
        roundSeconds={ROUND_MS / 1000}
      />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button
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
        <Button variant="ghost" onClick={reset}>
          <ArrowCounterClockwise aria-hidden />
          Reset
        </Button>
      </div>

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        <fieldset>
          <legend className="type-small">Who sees the hidden value</legend>
          <ul className="mt-3 flex flex-col gap-2">
            {AGENTS.map((a, i) => (
              <li key={a} className="flex items-center justify-between gap-4">
                <span className="type-small tabular">{a}</span>
                <SegmentedControl
                  aria-label={`${a}: clear or in the fog`}
                  value={fog[i] ? "fog" : "clear"}
                  onValueChange={(v) => {
                    setFog((f) => f.map((x, j) => (j === i ? v === "fog" : x)));
                    setLive(
                      v === "fog"
                        ? `${a} is in the fog: it leans on the last price.`
                        : `${a} is out of the fog: it sees the hidden value clearly.`
                    );
                  }}
                  options={[
                    { value: "clear", label: "Clear" },
                    { value: "fog", label: "In fog" },
                  ]}
                />
              </li>
            ))}
          </ul>
          <p className="mt-3 type-caption text-muted-foreground">
            Clear: {clear.join(" ") || "none"}. In fog: {inFog.join(" ") || "none"}.
          </p>
        </fieldset>

        <div className="flex flex-col gap-6">
          <SliderField
            label="Information gap, fog density"
            valueText={(gap / 100).toFixed(2)}
            min={0}
            max={100}
            step={5}
            value={[gap]}
            onValueChange={([v]) => setGap(v)}
            minLabel="0, everyone sees it"
            maxLabel="1, the fog sees nothing"
          />
          <p className="-mt-4 type-caption text-muted-foreground">
            How much less an agent in the fog knows about the hidden value.
          </p>
          <div>
            <p id="ag-rules-l" className="type-small">
              Rules version
            </p>
            <SegmentedControl
              className="mt-2"
              aria-labelledby="ag-rules-l"
              value={rules}
              onValueChange={setRules}
              options={[
                { value: "v1", label: "v1" },
                { value: "v2", label: "v2, revised" },
              ]}
            />
            <p className="mt-2 type-caption text-muted-foreground" aria-live="polite">
              {RULE_TEXT[rules]}
            </p>
          </div>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {live}
      </p>
      <figcaption className="mt-6 max-w-caption type-caption text-muted-foreground">
        Toy model, not the research code or its results.
      </figcaption>
    </figure>
  );
}
