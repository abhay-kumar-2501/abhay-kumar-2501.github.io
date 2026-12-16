"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { clamp } from "es-toolkit";
import { useEventListener, useMediaQuery } from "usehooks-ts";

import { Legend } from "@/components/content/figure-frame";
import { useReducedMotion } from "@/components/charts/use-reduced-motion";
import { Button } from "@/components/ui/button";
import { SliderField } from "@/components/ui/slider";
import { formatPercent } from "@/lib/sentiment-format";
import { GuessChart, BUCKET_COUNT, finishLine, lastDrawn, straightLine, useHoldoutMath, type Buckets, type HoldoutRow } from "./guess-chart";
import { NoScriptAnswer } from "./guess-answer";
import { GUESS, GUESS_EVENT, GUESS_STORAGE_KEY, guessPrompt, pct, pctWords, guessFeedback, type HoldoutEnd } from "./guess-content";

/**
 * the strategy guess, a section on Work (id `guess`), after the research and before the tools. One question on the actual
 * holdout: the visitor draws where the strategy went, then sees what actually happened.
 * - Layout from 1024px: chart and caption in columns 1 to 8; instruction or result, slider and buttons in 9 to 12,
 *   top-aligned to the plot. Below that, one column: chart, controls, caption.
 * - Drawing by mouse, pen or touch (GuessChart). The end-point slider sets a straight line from the cut instead.
 * - "Check my line" stays aria-disabled until a line exists. It is never truly disabled, so focus is not lost
 *   when "Start over" turns back into it; Start over then moves focus to the slider, the next thing to act on.
 * - After "Skip to the answer" the slider and the "Your line" legend item are hidden: there is no line to show.
 * - Progress lives in sessionStorage ("ak-strategy-guess"), so a reload or a trip to a case resumes. It is saved at commit
 *   points at once and while drawing once the input rests; GUESS_EVENT fires when the call is made, skipped or
 *   started over, so the case-study row above (AnswerGate) prints its holdout figures only once the call is made or skipped.
 * - The result: what the visitor drew against where our strategy and buy and hold finished, one plain sentence on
 *   their call (guessFeedback), the month their line left ours, then the case study as the next step. On the chart the
 *   three lines end in labelled figures (Your line, Strategy, Buy and hold).
 * - The reveal runs only after "Check my line" or "Skip to the answer": the visitor's line stays, the truth draws
 *   in over 1200ms, the gap shades in 300ms, the end label fades in 200ms. With reduced motion it is instant.
 * The server renders the resting state (prompt, chart, caption), so the section reads without JS. The holdout rows
 * and end figures come in as props from the server wrapper (./strategy-guess.tsx), so the study's JSON is not in
 * the Work bundle.
 */

type State = {
  drawn: Buckets | null;
  /** The slider's value (the end point of a slider line). */
  sliderValue: number;
  /** The visitor's checked guess; null if they skipped to the answer. */
  guess: number | null;
  revealed: boolean;
  /** The previous run's call, shown as "Your last guess". */
  prev: number | null;
};

const fresh = (prev: number | null = null): State => ({ drawn: null, sliderValue: GUESS.start, guess: null, revealed: false, prev });

const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const empty = (): Buckets => Array(BUCKET_COUNT).fill(null);

function load(): State | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(GUESS_STORAGE_KEY) || "null");
    if (!s || typeof s !== "object") return null;
    const drawn =
      Array.isArray(s.drawn) && s.drawn.length === BUCKET_COUNT && s.drawn.every((x: unknown) => x === null || num(x)) ? (s.drawn as Buckets) : null;
    return {
      drawn,
      sliderValue: num(s.sliderValue) ? clamp(Math.round(s.sliderValue), GUESS.min, GUESS.max) : GUESS.start,
      guess: num(s.guess) ? clamp(Math.round(s.guess), GUESS.min, GUESS.max) : null,
      revealed: s.revealed === true,
      prev: num(s.prev) ? clamp(Math.round(s.prev), GUESS.min, GUESS.max) : null,
    };
  } catch {
    return null;
  }
}

export function StrategyGuessClient({ rows, end }: { rows: readonly HoldoutRow[]; end: HoldoutEnd }) {
  const reduce = useReducedMotion();
  const math = useHoldoutMath(rows);
  const [st, setSt] = useState<State>(() => fresh());
  const [restored, setRestored] = useState(false);
  const [phase, setPhase] = useState(0);
  const [instant, setInstant] = useState(false);
  // Touch wording for the help line; false on the server and the first client render.
  const touch = useMediaQuery("(pointer: coarse), (max-width: 700px)", { initializeWithValue: false });
  const rootRef = useRef<HTMLElement>(null);
  const goRef = useRef<HTMLButtonElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const promptId = useId();
  const titleId = useId();

  const buckets = st.drawn ?? empty();
  const hasLine = lastDrawn(buckets) >= 0;
  const value = st.revealed && st.guess != null ? st.guess : st.sliderValue;
  const skipped = st.revealed && st.guess == null;

  /* ---- restore, persist ---- */
  useEffect(() => {
    // One-time hydration from sessionStorage (the server always renders the resting state).
    const restore = () => {
      const s = load();
      if (s) {
        setSt(s);
        if (s.revealed) {
          setInstant(true);
          setPhase(4);
        }
      }
      setRestored(true);
    };
    restore();
  }, []);
  // Saving: commit points (check, skip, start over: `revealed` or `prev` changes) save at once; drawing and the
  // slider, which change the state on every pointer sample or key repeat, save once the input has rested for
  // 250ms, and whatever is pending is saved when the section unmounts or the page is hidden. GUESS_EVENT fires only
  // when what AnswerGate reads (revealed, prev) changes: the case-study row above this section shows its figures once
  // the call has been made or skipped (answer-gate.tsx).
  const savedJson = useRef<string | null>(null);
  const savedGate = useRef<string | null>(null);
  const latest = useRef(st);
  const restoredRef = useRef(false);
  const save = useCallback((s: State) => {
    const json = JSON.stringify(s);
    if (json === savedJson.current) return;
    savedJson.current = json;
    try {
      sessionStorage.setItem(GUESS_STORAGE_KEY, json);
    } catch {}
    const gate = `${s.revealed}:${s.prev}`;
    if (gate === savedGate.current) return;
    savedGate.current = gate;
    window.dispatchEvent(new Event(GUESS_EVENT));
  }, []);
  useEffect(() => {
    latest.current = st;
    restoredRef.current = restored;
    if (!restored) return;
    if (`${st.revealed}:${st.prev}` !== savedGate.current) {
      save(st);
      return;
    }
    const t = setTimeout(() => save(st), 250);
    return () => clearTimeout(t);
  }, [st, restored, save]);
  useEffect(
    () => () => {
      if (restoredRef.current) save(latest.current);
    },
    [save]
  );
  useEventListener("pagehide", () => {
    if (restoredRef.current) save(latest.current);
  });

  /* ---- the reveal: four beats ---- */
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);
  const startReveal = () => {
    clearTimers();
    if (reduce) {
      setInstant(true);
      setPhase(4);
      return;
    }
    // Beat 1: the visitor's line stays and the truth is armed (hidden). Commit and lay that out first, so beat 2's
    // stroke-dashoffset transition runs from it.
    flushSync(() => {
      setInstant(false);
      setPhase(1);
    });
    rootRef.current?.getBoundingClientRect();
    setPhase(2); // beat 2: the truth draws in, 1200ms
    timers.current.push(setTimeout(() => setPhase(3), 1200)); // beat 3: the gap shades in, 300ms
    timers.current.push(setTimeout(() => setPhase(4), 1500)); // beat 4: the end label, 200ms
  };

  /* ---- inputs ---- */
  const setValue = (v: number) => {
    if (st.revealed) return;
    const val = clamp(Math.round(v), GUESS.min, GUESS.max);
    setSt((s) => ({ ...s, sliderValue: val, drawn: straightLine(math.cutVal, val) }));
  };
  const onBuckets = useCallback(
    (B: Buckets) => {
      setSt((s) => {
        if (s.revealed) return s;
        const md = lastDrawn(B);
        return {
          ...s,
          drawn: B.map((x) => (x == null ? null : Math.round(x * 10) / 10)),
          sliderValue: md >= 0 ? clamp(Math.round(B[md] as number), GUESS.min, GUESS.max) : s.sliderValue,
        };
      });
    },
    [],
  );

  const check = () => {
    let B = st.drawn ?? empty();
    if (lastDrawn(B) < 0) return;
    B = finishLine(B, math.cutVal).map((x) => (x == null ? null : Math.round(x * 10) / 10)); // undrawn: carried flat
    const final = clamp(Math.round(B[BUCKET_COUNT - 1] as number), GUESS.min, GUESS.max);
    setSt((s) => ({ ...s, drawn: B, guess: final, sliderValue: final, revealed: true }));
    startReveal();
  };
  const skip = () => {
    setSt((s) => ({ ...s, drawn: null, guess: null, revealed: true }));
    startReveal();
    // The skip button unmounts: keep keyboard focus in the control row.
    requestAnimationFrame(() => goRef.current?.focus({ preventScroll: true }));
  };
  // Start over keeps this run's call as a ghost, so the next run can be compared with it.
  const restart = () => {
    clearTimers();
    setInstant(false);
    setPhase(0);
    flushSync(() => setSt((s) => fresh(s.guess ?? s.prev)));
    // "Check my line" is aria-disabled again (no line yet): move focus to the end-point slider instead.
    rootRef.current?.querySelector<HTMLElement>('[role="slider"]')?.focus({ preventScroll: true });
  };

  /* ---- copy ---- */
  const divergence = st.revealed && st.guess != null ? math.divergenceMonth(buckets) : null;
  const help = touch ? GUESS.helpTouch : GUESS.help;
  const chartLabel = useMemo(() => {
    let s = `Chart of the holdout (days the model never saw), January 2024 to January 2026. Buy and hold finishes at ${formatPercent(end.buyHold)}. The strategy is shown up to ${math.cutMonth}`;
    if (st.revealed) s += `, then finishes at ${formatPercent(end.strategy)}.` + (st.guess != null ? ` Your line ends at ${pct(st.guess)}.` : "");
    else s += hasLine ? `. Your line ends at ${pct(value)}.` : ".";
    return s;
  }, [math.cutMonth, st.revealed, st.guess, hasLine, value, end]);

  const legend = [
    { label: "Buy and hold", color: "var(--series-1)" },
    { label: "Our strategy", color: "var(--series-2)" },
    ...(skipped ? [] : [{ label: "Your line", color: "var(--series-3)" }]),
  ];

  return (
    <section ref={rootRef} id="guess" aria-labelledby={titleId} className="mt-section">
      <h2 id={titleId} className="max-w-h2 type-h2">
        Guess our strategy&apos;s result
      </h2>
      <p id={promptId} className="mt-2 max-w-measure">
        {guessPrompt(end)}
      </p>
      <Legend className="mt-6" items={legend} />

      <div className="mt-3 grid grid-cols-1 gap-x-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8 lg:row-start-1">
          <GuessChart
            rows={rows}
            math={math}
            buckets={buckets}
            onBuckets={onBuckets}
            locked={st.revealed}
            phase={phase}
            instant={instant}
            ghost={st.prev}
            guess={st.revealed ? st.guess : null}
            label={chartLabel}
          />
        </div>

        {/* Instruction or result, then the slider alternative to drawing, then the buttons (set a line, then check it). */}
        <div className="mt-6 min-w-0 max-w-measure lg:col-span-4 lg:col-start-9 lg:row-span-2 lg:row-start-1 lg:mt-0">
          <noscript>
            <NoScriptAnswer end={end} />
          </noscript>
          <div className="[html:not(.js)_&]:hidden">
            <div aria-live="polite">
              {st.revealed ? (
                <>
                  <p>
                    {st.guess != null && <>You drew {pct(st.guess)}. </>}
                    Our strategy finished <b className="text-data-negative tabular">{formatPercent(end.strategy)}</b>,
                    against {formatPercent(end.buyHold)} for buy and hold.
                  </p>
                  {st.guess != null && (
                    <p className="mt-2 text-muted-foreground">
                      {guessFeedback(st.guess, end)}
                      {divergence ? ` Your line moved more than 10 points away from our strategy's line in ${divergence}.` : divergence === "" ? " Your line stayed within 10 points of our strategy's line the whole way." : ""}
                    </p>
                  )}
                  <p className="mt-2">It had looked good in the 2019 to 2023 validation period, but not on days it had never seen.</p>
                  <p className="mt-3 type-small">
                    <Link href={GUESS.link.href} className="link rounded-[2px]">
                      {GUESS.link.label}
                    </Link>
                  </p>
                </>
              ) : (
                <p className="text-muted-foreground">{help}</p>
              )}
            </div>

            {!skipped && (
              <div className="mt-4 max-w-72">
                <SliderField
                  label="Or set where your line ends"
                  valueText={(st.revealed ? st.guess != null : hasLine) ? pct(value) : ""}
                  aria-valuetext={hasLine ? pctWords(value) : `${pctWords(value)}, no line drawn yet`}
                  aria-describedby={promptId}
                  min={GUESS.min}
                  max={GUESS.max}
                  step={1}
                  value={[value]}
                  disabled={st.revealed}
                  onValueChange={(v) => setValue(v[0])}
                />
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-2">
              <Button
                ref={goRef}
                variant="outline"
                aria-disabled={st.revealed || hasLine ? undefined : true}
                onClick={st.revealed ? restart : check}
              >
                {st.revealed ? "Start over" : "Check my line"}
              </Button>
              {!st.revealed && (
                <Button variant="ghost" onClick={skip}>
                  Skip to the answer
                </Button>
              )}
            </div>
          </div>
        </div>

        <p className="mt-4 max-w-caption type-caption text-muted-foreground lg:col-span-8 lg:row-start-2">{GUESS.src}</p>
      </div>
    </section>
  );
}
