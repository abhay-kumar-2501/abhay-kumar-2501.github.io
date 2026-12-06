"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import Link from "next/link";

import { Legend } from "@/components/content/figure-frame";
import { useReducedMotion } from "@/components/charts/use-reduced-motion";
import { TryToolButton } from "@/components/site/live-window";
import { Button } from "@/components/ui/button";
import { SliderField } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { CallAnswers, MAIL_HREF, QuestionList } from "./call-answers";
import {
  CallChart,
  NB,
  finishLine,
  lastDrawn,
  straightLine,
  useHoldoutMath,
  type Buckets,
  type HoldoutRow,
} from "./call-chart";
import {
  ASK_LINE,
  MINUS,
  ROUNDS,
  closest,
  offBy,
  type Round,
  type RoundLink,
} from "./call-content";
import { CallScale } from "./call-scale";

/**
 * "Make the call", the home hero (plan §2, §8). Four short rounds, each a real result from the site: the visitor
 * makes a guess, then sees what actually happened, with a link into the matching case or tool. Ends on the three
 * questions I can't answer yet. Ported from assets/js/call.js:
 * - Round 1 is drawn on the real holdout (CallChart); rounds 2–4 are sliders on a number line (CallScale).
 * - Keyboard: every round's slider is the keyboard control (arrows ±1, PageUp/PageDown ±10, Home/End, Enter =
 *   "Check my line"/"Show me"). On round 1 the slider sets a straight line from the cut to its value; a keyboard
 *   visitor can check the line as it stands.
 * - Progress lives in sessionStorage ("ak-call", the old schema), so a reload or a trip to a case resumes.
 * - No scores, no timers that advance rounds, no autoplay. The reveal is the page's one orchestrated moment:
 *   the visitor's line stays, the truth draws in over 1200ms, the gap shades in 300ms, the end label fades in
 *   200ms. With reduced motion the final state shows at once.
 * The server renders round 1 at rest (the chart, the prompt, the facts), so the hero reads without JS.
 */

type Mode = "play" | "end" | "skip";
type State = {
  mode: Mode;
  r: number;
  far: number;
  revealed: boolean;
  g: (number | null)[];
  cur: number[];
  d: Buckets | null;
  prev: (number | null)[] | null;
};

const KEY = "ak-call";
const fresh = (): State => ({
  mode: "play",
  r: 0,
  far: 0,
  revealed: false,
  g: ROUNDS.map(() => null),
  cur: ROUNDS.map((x) => x.start),
  d: null,
  prev: null,
});

function load(): State | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (
      s &&
      ["play", "end", "skip"].includes(s.mode) &&
      s.r >= 0 &&
      s.r < ROUNDS.length &&
      Array.isArray(s.g) &&
      s.g.length === ROUNDS.length &&
      Array.isArray(s.cur) &&
      s.cur.length === ROUNDS.length
    ) {
      if (!(Array.isArray(s.d) && s.d.length === NB)) s.d = null;
      if (!(Array.isArray(s.prev) && s.prev.length === ROUNDS.length))
        s.prev = null;
      if (!(s.far >= 0 && s.far < ROUNDS.length)) s.far = s.r;
      return s as State;
    }
  } catch {}
  return null;
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));
const empty = (): Buckets => Array(NB).fill(null);

export function MakeTheCall({ rows }: { rows: readonly HoldoutRow[] }) {
  const reduce = useReducedMotion();
  const math = useHoldoutMath(rows);
  const [st, setSt] = useState<State>(fresh);
  const [restored, setRestored] = useState(false);
  const [phase, setPhase] = useState(0);
  const [instant, setInstant] = useState(false);
  const [kbFocus, setKbFocus] = useState(false);
  const [kbArmed, setKbArmed] = useState(false);
  const [touch, setTouch] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const promptRef = useRef<HTMLParagraphElement>(null);
  const endRef = useRef<HTMLHeadingElement>(null);
  const skipRef = useRef<HTMLHeadingElement>(null);
  const goRef = useRef<HTMLButtonElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const focusNext = useRef<"prompt" | "ctl" | "end" | "skip" | null>(null);
  const gistId = useId();
  const promptId = useId();
  const titleId = useId();

  const i = st.r;
  const Q = ROUNDS[i];
  const isChart = Q.kind === "chart";
  const buckets = st.d ?? empty();
  const maxD = lastDrawn(buckets);
  const hasLine = maxD >= 0;
  const ready = maxD + 1 >= Math.ceil(NB * 0.6);
  const ghost = st.prev && st.prev[i] != null ? st.prev[i] : null;
  const value =
    st.revealed && st.g[i] != null ? (st.g[i] as number) : st.cur[i];

  /* ---- restore, persist ---- */
  useEffect(() => {
    // One-time hydration from sessionStorage (the server always renders round 1 at rest).
    const restore = () => {
      const s = load();
      if (s) {
        setSt(s);
        if (s.mode === "play" && s.revealed && s.g[s.r] != null) {
          setInstant(true);
          setPhase(4);
        }
      }
      setRestored(true);
    };
    restore();
    const mq = window.matchMedia("(pointer: coarse), (max-width: 700px)");
    const on = () => setTouch(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  useEffect(() => {
    if (!restored) return;
    try {
      sessionStorage.setItem(KEY, JSON.stringify(st));
    } catch {}
  }, [st, restored]);

  /* ---- the reveal: four beats ---- */
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);
  const startReveal = (now: boolean) => {
    clearTimers();
    if (now || reduce) {
      setInstant(true);
      setPhase(4);
      return;
    }
    // Beat 1: the visitor's line stays and the truth is armed (hidden). Commit and lay that out first, so
    // beat 2's stroke-dashoffset transition runs from it.
    flushSync(() => {
      setInstant(false);
      setPhase(1);
    });
    rootRef.current?.getBoundingClientRect();
    setPhase(2); // beat 2: the truth draws in, 1200ms
    timers.current.push(setTimeout(() => setPhase(3), 1200)); // beat 3: the gap shades in, 300ms
    timers.current.push(setTimeout(() => setPhase(4), 1500)); // beat 4: the end label, 200ms
  };

  /* ---- focus after a view change ---- */
  useEffect(() => {
    const t = focusNext.current;
    if (!t) return;
    focusNext.current = null;
    const el =
      t === "prompt"
        ? promptRef.current
        : t === "end"
          ? endRef.current
          : t === "skip"
            ? skipRef.current
            : rootRef.current?.querySelector<HTMLElement>("[role=slider]");
    el?.focus({ preventScroll: true });
    // A freshly mounted slider thumb is not focusable until Radix has measured it: try once more.
    if (el && document.activeElement !== el) {
      const retry = setTimeout(() => {
        const again = t === "ctl" ? rootRef.current?.querySelector<HTMLElement>("[role=slider]") : el;
        again?.focus({ preventScroll: true });
      }, 60);
      timers.current.push(retry);
    }
    // If the panel's top has gone above the screen, bring it back.
    const top = rootRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0)
      window.scrollTo({
        top: Math.max(0, window.scrollY + top - 12),
        behavior: reduce ? "instant" : "smooth",
      });
  });

  const view = (
    fn: (s: State) => State,
    focus: typeof focusNext.current,
    revealNow: boolean,
  ) => {
    clearTimers();
    setKbArmed(false);
    setSt((s) => {
      const n = fn(s);
      return { ...n, far: Math.max(n.far, n.mode === "play" ? n.r : n.far) };
    });
    focusNext.current = focus;
    if (revealNow) {
      setInstant(true);
      setPhase(4);
    } else {
      setPhase(0);
    }
  };

  /* ---- inputs ---- */
  const setValue = (v: number) => {
    if (st.revealed) return;
    const val = clamp(Math.round(v), Q.min, Q.max);
    setSt((s) => {
      const cur = s.cur.slice();
      cur[s.r] = val;
      return isChart
        ? { ...s, cur, d: straightLine(math.cutVal, val) }
        : { ...s, cur };
    });
  };
  const onBuckets = useCallback(
    (B: Buckets) =>
      setSt((s) => {
        if (s.revealed) return s;
        const md = lastDrawn(B);
        const cur = s.cur.slice();
        if (md >= 0)
          cur[0] = clamp(
            Math.round(B[md] as number),
            ROUNDS[0].min,
            ROUNDS[0].max,
          );
        return {
          ...s,
          d: B.map((x) => (x == null ? null : Math.round(x * 10) / 10)),
          cur,
        };
      }),
    [],
  );

  const showMe = () => {
    if (st.revealed) return next();
    let g = value;
    let d = st.d;
    if (isChart) {
      let B = d ?? empty();
      if (lastDrawn(B) + 1 < Math.ceil(NB * 0.6)) {
        if (!kbArmed) return;
        B = straightLine(math.cutVal, st.cur[0]); // the slider's value is a call in itself, even untouched
      }
      B = finishLine(B, math.cutVal); // anything undrawn is carried flat from the last point
      d = B.map((x) => (x == null ? null : Math.round(x * 10) / 10));
      g = clamp(Math.round(B[NB - 1] as number), Q.min, Q.max);
    }
    setSt((s) => {
      const gg = s.g.slice();
      gg[s.r] = g;
      const cur = s.cur.slice();
      cur[s.r] = g;
      return { ...s, g: gg, cur, d: isChart ? d : s.d, revealed: true };
    });
    startReveal(false);
    // The slider is disabled once the answer shows: keep keyboard focus on the button that now says "Next question".
    goRef.current?.focus({ preventScroll: true });
  };
  const next = () => {
    if (st.r < ROUNDS.length - 1)
      view(
        (s) => ({ ...s, r: s.r + 1, revealed: s.g[s.r + 1] != null }),
        st.g[st.r + 1] != null ? "prompt" : "ctl",
        st.g[st.r + 1] != null,
      );
    else view((s) => ({ ...s, mode: "end" }), "end", false);
  };
  const goTo = (k: number) =>
    view(
      (s) => ({ ...s, mode: "play", r: k, revealed: s.g[k] != null }),
      "prompt",
      st.g[k] != null,
    );
  const skip = () => view((s) => ({ ...s, mode: "skip" }), "skip", false);
  // Start over keeps this run's calls as ghosts, so the next run can be compared with it.
  const restart = () =>
    view(
      (s) => ({
        ...fresh(),
        prev: s.g.some((x) => x != null) ? s.g.slice() : s.prev,
      }),
      "ctl",
      false,
    );

  /* ---- copy ---- */
  const part = isChart && st.revealed ? math.parts(buckets) : null;
  const help = isChart && touch && Q.helpTouch ? Q.helpTouch : Q.help;
  const chartLabel = useMemo(() => {
    const end = (k: 1 | 2) => {
      const v = (rows[rows.length - 1][k] - 1) * 100;
      return (v < 0 ? MINUS : "+") + Math.abs(v).toFixed(2) + "%";
    };
    let s = `Holdout chart, January 2024 to January 2026. Buy and hold finishes at ${end(1)}. The strategy is shown up to ${math.cutMonth}`;
    if (st.revealed && isChart)
      s += `, then finishes at ${end(2)}. Your line ends at ${Q.fmt(value)}.`;
    else s += hasLine ? `. Your line ends at ${Q.fmt(value)}.` : ".";
    return s;
  }, [rows, math.cutMonth, st.revealed, isChart, hasLine, value, Q]);

  const goLabel = st.revealed
    ? i === ROUNDS.length - 1
      ? "Three I can’t answer yet"
      : "Next question"
    : isChart
      ? "Check my line"
      : "Show me";
  const goDisabled = !st.revealed && isChart && !ready && !kbArmed;

  const toolLink = (l: Extract<RoundLink, { toolId: string }>) => (
    <TryToolButton toolId={l.toolId}>{l.label}</TryToolButton>
  );
  const roundLink = (l: RoundLink) =>
    "href" in l ? (
      <Link href={l.href} className="link rounded-sm type-small">
        {l.label}
      </Link>
    ) : (
      <span className="-ml-1">{toolLink(l)}</span>
    );

  let body: ReactNode;
  if (st.mode === "end") {
    const c = closest(st.g);
    body = (
      <div className="mt-6">
        <h3 ref={endRef} tabIndex={-1} className="type-h4">
          Three I can’t answer yet
        </h3>
        <QuestionList className="mt-3" />
        <p className="mt-4 max-w-measure">{ASK_LINE}</p>
        {c && (
          <p className="mt-2 max-w-measure text-muted-foreground">
            Your four calls against the data: {c} was your closest.
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Button asChild>
            <a href={MAIL_HREF}>Email me</a>
          </Button>
          <Link href="/work" className="link rounded-sm type-small">
            See all the work
          </Link>
          <Button variant="ghost" onClick={restart}>
            Start over
          </Button>
        </div>
      </div>
    );
  } else if (st.mode === "skip") {
    body = (
      <div className="mt-6">
        <CallAnswers
          headingRef={skipRef}
          toolLink={toolLink}
          actions={
            <Button variant="ghost" onClick={restart}>
              Start over
            </Button>
          }
        />
      </div>
    );
  } else {
    body = (
      <>
        <p
          ref={promptRef}
          id={promptId}
          tabIndex={-1}
          className="mt-3 max-w-measure"
        >
          {Q.prompt}
        </p>

        <div className="mt-6">
          {isChart ? (
            <>
              <Legend
                className="mb-3"
                items={[
                  { label: "Buy & hold", color: "var(--series-1)" },
                  { label: "Strategy", color: "var(--series-2)" },
                  { label: "Your line", color: "var(--series-3)" },
                ]}
              />
              <CallChart
                rows={rows}
                buckets={buckets}
                onBuckets={onBuckets}
                locked={st.revealed}
                phase={phase}
                instant={instant}
                ghost={ghost}
                kbFocus={kbFocus}
                label={chartLabel}
                bhLabel="Buy & hold"
                stLabel="Strategy"
              />
            </>
          ) : (
            <CallScale
              Q={Q}
              value={value}
              revealed={st.revealed}
              phase={phase}
              instant={instant}
              ghost={ghost}
            />
          )}
        </div>

        <div
          className={cn(
            isChart ? "mt-4 sm:pl-11" : "mt-2",
            "[html:not(.js)_&]:hidden",
          )}
          onFocus={(e) => {
            if ((e.target as HTMLElement).matches(":focus-visible")) {
              setKbFocus(true);
              if (!st.revealed) setKbArmed(true); // a keyboard visitor can check the line as it stands
            }
          }}
          onBlur={() => setKbFocus(false)}
        >
          <SliderField
            label={isChart ? "Or set the end point here" : "Your guess"}
            valueText={isChart && !hasLine ? "—" : Q.fmt(value)}
            aria-valuetext={Q.words(value)}
            aria-describedby={promptId}
            min={Q.min}
            max={Q.max}
            step={1}
            value={[value]}
            disabled={st.revealed}
            onValueChange={(v) => setValue(v[0])}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                showMe();
              }
            }}
            minLabel={isChart ? Q.scale[0].label : undefined}
            maxLabel={isChart ? Q.scale[Q.scale.length - 1].label : undefined}
          />
        </div>

        <p className="mt-3 max-w-caption type-caption text-muted-foreground">
          {Q.src}
        </p>

        <div className="mt-4 max-w-measure sm:min-h-[5.5rem] [html:not(.js)_&]:hidden">
          <div aria-live="polite">
            {st.revealed && st.g[i] != null ? (
              <p>
                <span className="mr-2 type-small text-muted-foreground">
                  {offBy(Q, st.g[i] as number)}.
                </span>
                <Reveal i={i} g={Q.fmt(st.g[i] as number)} part={part} />
              </p>
            ) : (
              <p className="text-muted-foreground">{help}</p>
            )}
          </div>
          {st.revealed && <div className="mt-2">{roundLink(Q.link)}</div>}
        </div>

        <div className="mt-6 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-6 [html:not(.js)_&]:hidden">
          <Button ref={goRef} onClick={showMe} disabled={goDisabled}>
            {goLabel}
          </Button>
          <span className="flex">
            <Button variant="ghost" onClick={skip} aria-describedby={gistId}>
              Skip to the answers
            </Button>
            <span id={gistId} className="sr-only">
              Four questions I asked, and what the data said
            </span>
          </span>
        </div>
      </>
    );
  }

  return (
    <section ref={rootRef} aria-labelledby={titleId} className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h2 id={titleId} className="type-h3">
          Make the call
        </h2>
        {st.mode === "play" && <Steps st={st} onGo={goTo} />}
      </div>
      {body}
    </section>
  );
}

/** The four questions, as a real sequence: any question already reached can be opened again (call.js setTicks). */
function Steps({ st, onGo }: { st: State; onGo: (k: number) => void }) {
  return (
    <div
      role="group"
      aria-label="The four questions"
      className="-mr-2 flex items-center [html:not(.js)_&]:hidden"
    >
      <span
        className="mr-1 type-small text-muted-foreground"
        aria-hidden="true"
      >
        Question
      </span>
      {ROUNDS.map((Q, k) => {
        const g = st.g[k];
        const done = g != null;
        const reach = done || k <= st.far;
        const on = k === st.r;
        return (
          <button
            key={k}
            type="button"
            disabled={!reach || on}
            aria-current={on ? "step" : undefined}
            aria-label={
              `Question ${k + 1}` +
              (done
                ? `: your call ${Q.fmt(g)}, actual ${Q.actualLabel}`
                : reach
                  ? ", not answered yet"
                  : ", not reached yet") +
              (on ? " (this one)" : "")
            }
            onClick={() => onGo(k)}
            className={cn(
              "relative flex size-8 items-center justify-center rounded-sm type-small tabular transition-colors duration-120",
              on
                ? "text-foreground after:absolute after:inset-x-2 after:bottom-0.5 after:h-0.5 after:bg-primary"
                : reach
                  ? "text-primary hover:bg-accent"
                  : "text-subtle disabled:cursor-default",
            )}
          >
            {k + 1}
          </button>
        );
      })}
    </div>
  );
}

/** The reveal copy, word for word from call.js ROUNDS[].reveal. */
function Reveal({ i, g, part }: { i: number; g: string; part: string | null }) {
  if (i === 0)
    return (
      <>
        You drew {g}. It finished{" "}
        <b className="text-data-negative tabular">{MINUS}12.95%</b>.
        {part
          ? ` Your line and ours part ways in ${part}.`
          : part === ""
            ? " Your line stayed within 10 points of ours the whole way."
            : ""}{" "}
        In validation it had looked like skill. On days it hadn’t seen, it
        wasn’t.
      </>
    );
  if (i === 1)
    return (
      <>
        <b className="tabular">49.81%.</b> A coin flip. Good news about the
        market was already in the price by the time it was published.
      </>
    );
  if (i === 2)
    return (
      <>
        <b className="tabular">$6–13M.</b> I built Tie-Out to walk a figure like
        this down, one vendor match at a time. If its number looks wrong to you,
        I’d like to know.
      </>
    );
  return (
    <>
      <b className="tabular">16 cents.</b> Those six companies have promised
      $1.7 trillion in borrowing and leases. What happens to the fund if the
      build-out doesn’t pay off? I don’t know yet.
    </>
  );
}

export type { Round };
