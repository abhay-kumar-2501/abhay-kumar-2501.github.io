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
import { CallChart, NB, finishLine, lastDrawn, straightLine, useHoldoutMath, type Buckets, type HoldoutRow } from "./call-chart";
import { CallAnswer } from "./call-answers";
import { CALL, CALL_EVENT, CALL_KEY, callPrompt, pct, pctWords, verdict, type CallEnd } from "./call-content";

/**
 * "Make the call", the home page's one interaction, in its own section under the hero. One question on the actual
 * holdout: the visitor draws where the strategy went, then sees what actually happened.
 * - Layout from 1024px: chart and caption in columns 1 to 8; instruction or result, slider and buttons in 9 to 12,
 *   top-aligned to the plot. Below that, one column: chart, controls, caption.
 * - Drawing by mouse, pen or touch (CallChart). The end-point slider sets a straight line from the cut instead.
 * - "Check my line" stays aria-disabled until a line exists. It is never truly disabled, so focus is not lost
 *   when "Start over" turns back into it; Start over then moves focus to the slider, the next thing to act on.
 * - After "Skip to the answer" the slider and the "Your line" legend item are hidden: there is no line to show.
 * - Progress lives in sessionStorage ("ak-call-q1"), so a reload or a trip to a case resumes. It is saved at commit
 *   points at once and while drawing once the input rests; CALL_EVENT fires when the call is made, skipped or
 *   started over, so the case-study row below (CallGate) prints its holdout figures only once the call is made or skipped.
 * - The result: what the visitor drew against where our strategy and buy and hold finished, one plain sentence on
 *   their call (verdict), the month their line left ours, then the case study as the next step. On the chart the
 *   three lines end in labelled figures (Your line, Strategy, Buy and hold).
 * - The reveal runs only after "Check my line" or "Skip to the answer": the visitor's line stays, the truth draws
 *   in over 1200ms, the gap shades in 300ms, the end label fades in 200ms. With reduced motion it is instant.
 * The server renders the resting state (prompt, chart, caption), so the section reads without JS. The holdout rows
 * and end figures come in as props from the server wrapper (./make-the-call.tsx), so the study's JSON is not in
 * the Home bundle.
 */

type State = {
  d: Buckets | null;
  /** The slider's value (the end point of a slider line). */
  cur: number;
  /** The visitor's checked call; null if they skipped to the answer. */
  g: number | null;
  revealed: boolean;
  /** The previous run's call, shown as "Last time". */
  prev: number | null;
};

const fresh = (prev: number | null = null): State => ({ d: null, cur: CALL.start, g: null, revealed: false, prev });

const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const empty = (): Buckets => Array(NB).fill(null);

function load(): State | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(CALL_KEY) || "null");
    if (!s || typeof s !== "object") return null;
    const d =
      Array.isArray(s.d) && s.d.length === NB && s.d.every((x: unknown) => x === null || num(x)) ? (s.d as Buckets) : null;
    return {
      d,
      cur: num(s.cur) ? clamp(Math.round(s.cur), CALL.min, CALL.max) : CALL.start,
      g: num(s.g) ? clamp(Math.round(s.g), CALL.min, CALL.max) : null,
      revealed: s.revealed === true,
      prev: num(s.prev) ? clamp(Math.round(s.prev), CALL.min, CALL.max) : null,
    };
  } catch {
    return null;
  }
}

export function MakeTheCallClient({ rows, end }: { rows: readonly HoldoutRow[]; end: CallEnd }) {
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

  const buckets = st.d ?? empty();
  const hasLine = lastDrawn(buckets) >= 0;
  const value = st.revealed && st.g != null ? st.g : st.cur;
  const skipped = st.revealed && st.g == null;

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
  // 250ms, and whatever is pending is saved when the section unmounts or the page is hidden. CALL_EVENT fires only
  // when what CallGate reads (revealed, prev) changes: the case-study row under this section shows its figures once
  // the call has been made or skipped (call-gate.tsx).
  const savedJson = useRef<string | null>(null);
  const savedGate = useRef<string | null>(null);
  const latest = useRef(st);
  const restoredRef = useRef(false);
  const save = useCallback((s: State) => {
    const json = JSON.stringify(s);
    if (json === savedJson.current) return;
    savedJson.current = json;
    try {
      sessionStorage.setItem(CALL_KEY, json);
    } catch {}
    const gate = `${s.revealed}:${s.prev}`;
    if (gate === savedGate.current) return;
    savedGate.current = gate;
    window.dispatchEvent(new Event(CALL_EVENT));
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
    const val = clamp(Math.round(v), CALL.min, CALL.max);
    setSt((s) => ({ ...s, cur: val, d: straightLine(math.cutVal, val) }));
  };
  const onBuckets = useCallback(
    (B: Buckets) => {
      setSt((s) => {
        if (s.revealed) return s;
        const md = lastDrawn(B);
        return {
          ...s,
          d: B.map((x) => (x == null ? null : Math.round(x * 10) / 10)),
          cur: md >= 0 ? clamp(Math.round(B[md] as number), CALL.min, CALL.max) : s.cur,
        };
      });
    },
    [],
  );

  const check = () => {
    let B = st.d ?? empty();
    if (lastDrawn(B) < 0) return;
    B = finishLine(B, math.cutVal).map((x) => (x == null ? null : Math.round(x * 10) / 10)); // undrawn: carried flat
    const g = clamp(Math.round(B[NB - 1] as number), CALL.min, CALL.max);
    setSt((s) => ({ ...s, d: B, g, cur: g, revealed: true }));
    startReveal();
  };
  const skip = () => {
    setSt((s) => ({ ...s, d: null, g: null, revealed: true }));
    startReveal();
    // The skip button unmounts: keep keyboard focus in the control row.
    requestAnimationFrame(() => goRef.current?.focus({ preventScroll: true }));
  };
  // Start over keeps this run's call as a ghost, so the next run can be compared with it.
  const restart = () => {
    clearTimers();
    setInstant(false);
    setPhase(0);
    flushSync(() => setSt((s) => fresh(s.g ?? s.prev)));
    // "Check my line" is aria-disabled again (no line yet): move focus to the end-point slider instead.
    rootRef.current?.querySelector<HTMLElement>('[role="slider"]')?.focus({ preventScroll: true });
  };

  /* ---- copy ---- */
  const part = st.revealed && st.g != null ? math.parts(buckets) : null;
  const help = touch ? CALL.helpTouch : CALL.help;
  const chartLabel = useMemo(() => {
    let s = `Chart of the holdout (days the model never saw), January 2024 to January 2026. Buy and hold finishes at ${formatPercent(end.buyHold)}. The strategy is shown up to ${math.cutMonth}`;
    if (st.revealed) s += `, then finishes at ${formatPercent(end.strategy)}.` + (st.g != null ? ` Your line ends at ${pct(st.g)}.` : "");
    else s += hasLine ? `. Your line ends at ${pct(value)}.` : ".";
    return s;
  }, [math.cutMonth, st.revealed, st.g, hasLine, value, end]);

  const legend = [
    { label: "Buy and hold", color: "var(--series-1)" },
    { label: "Our strategy", color: "var(--series-2)" },
    ...(skipped ? [] : [{ label: "Your line", color: "var(--series-3)" }]),
  ];

  return (
    <section ref={rootRef} aria-labelledby={titleId} className="mt-section">
      <h2 id={titleId} className="max-w-h2 type-h2">
        Guess our strategy&apos;s result
      </h2>
      <p id={promptId} className="mt-2 max-w-measure">
        {callPrompt(end)}
      </p>
      <Legend className="mt-6" items={legend} />

      <div className="mt-3 grid grid-cols-1 gap-x-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8 lg:row-start-1">
          <CallChart
            rows={rows}
            math={math}
            buckets={buckets}
            onBuckets={onBuckets}
            locked={st.revealed}
            phase={phase}
            instant={instant}
            ghost={st.prev}
            call={st.revealed ? st.g : null}
            label={chartLabel}
          />
        </div>

        {/* Instruction or result, then the slider alternative to drawing, then the buttons (set a line, then check it). */}
        <div className="mt-6 min-w-0 max-w-measure lg:col-span-4 lg:col-start-9 lg:row-span-2 lg:row-start-1 lg:mt-0">
          <noscript>
            <CallAnswer end={end} />
          </noscript>
          <div className="[html:not(.js)_&]:hidden">
            <div aria-live="polite">
              {st.revealed ? (
                <>
                  <p>
                    {st.g != null && <>You drew {pct(st.g)}. </>}
                    Our strategy finished <b className="text-data-negative tabular">{formatPercent(end.strategy)}</b>,
                    against {formatPercent(end.buyHold)} for buy and hold.
                  </p>
                  {st.g != null && (
                    <p className="mt-2 text-muted-foreground">
                      {verdict(st.g, end)}
                      {part ? ` Your line moved more than 10 points away from our strategy's line in ${part}.` : part === "" ? " Your line stayed within 10 points of our strategy's line the whole way." : ""}
                    </p>
                  )}
                  <p className="mt-2">It had done well on the 2019 to 2023 data we tuned it on, but not on days it had never seen.</p>
                  <p className="mt-3 type-small">
                    <Link href={CALL.link.href} className="link rounded-[2px]">
                      {CALL.link.label}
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
                  valueText={(st.revealed ? st.g != null : hasLine) ? pct(value) : ""}
                  aria-valuetext={hasLine ? pctWords(value) : `${pctWords(value)}, no line drawn yet`}
                  aria-describedby={promptId}
                  min={CALL.min}
                  max={CALL.max}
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

        <p className="mt-4 max-w-caption type-caption text-muted-foreground lg:col-span-8 lg:row-start-2">{CALL.src}</p>
      </div>
    </section>
  );
}
