"use client";

import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { LineSubject } from "@visx/annotation";
import { AxisBottom, AxisLeft } from "@visx/axis";
import { GridRows } from "@visx/grid";
import { useParentSize } from "@visx/responsive";
import { scaleLinear } from "@visx/scale";
import { Bar, Line, LinePath } from "@visx/shape";
import { Text } from "@visx/text";

import { FootnoteRef } from "@/components/content/footnote-ref";
import { note } from "@/components/sentiment/notes";
import { Button } from "@/components/ui/button";
import { SliderField } from "@/components/ui/slider";
import { accuracyRows, formatDate, holdoutRows, type AccuracyRow } from "@/lib/sentiment";
import { cn } from "@/lib/utils";

/**
 * Fig. 4, the coin test: "Was 66% ever evidence?" The model's rolling 60-day accuracy over the 522 holdout days,
 * against the rolling 60-day hit rates of coins the visitor flips (simulated here, new every visit).
 *
 * Ported from the old coin.js: the visitor sets the coin's hit rate (40–60%, 50% is a fair coin); each coin keeps
 * its 522 uniform draws, thresholded by that rate, so moving the slider re-reads the same coins. The read-out
 * comes from 2,000 seeded coins per rate (note 8), the same for everyone; at 50% it is the old page's sentence word
 * for word. The 66% and 34% rules are the thresholds it counts. Drawn with visx; still, no animation.
 */

const N = 522;
const WIN = 60;
const SIMS = 2000;
const MAX_DRAWN = 40;
const KEEP = 2000;
const MODEL = 0.4981;
const Y_MIN = 0.2;
const Y_MAX = 0.8;
const HIT = 40 / WIN - 1e-9;
const H = 300;
const M = { l: 44, r: 72, t: 12, b: 28 };
const TICK_TEXT = { className: "fill-subtle type-caption tabular", fontFamily: "inherit" } as const;

// Trading-day dates of the holdout (the $1 start row dropped): day i of a coin is holdout day i.
const DAY_YEARS = holdoutRows.filter((r) => !r.isStart).map((r) => r.year);
const DAY_DATES = holdoutRows.filter((r) => !r.isStart).map((r) => r.date);
const ACC_FIRST_DAY = DAY_YEARS.findIndex((y) => Math.abs(y - accuracyRows[0].year) < 1e-6);

const mulberry = (seed: number) => () => {
  let a = seed | 0;
  a = (a + 0x6d2b79f5) | 0;
  seed = a;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/* ---------- read-out statistics, seeded, cached per rate (old coin.js) */
const statCache = new Map<number, { hi: number; lo: number }>();
function stats(p: number) {
  const hit = statCache.get(p);
  if (hit) return hit;
  const q = p / 100;
  const rnd = mulberry(46500 + p);
  const x = new Uint8Array(N);
  let hi = 0;
  let lo = 0;
  for (let c = 0; c < SIMS; c++) {
    let s = 0;
    let mx = 0;
    let mn = WIN;
    for (let i = 0; i < N; i++) {
      x[i] = rnd() < q ? 1 : 0;
      s += x[i];
      if (i >= WIN) s -= x[i - WIN];
      if (i >= WIN - 1) {
        if (s > mx) mx = s;
        if (s < mn) mn = s;
      }
    }
    if (mx >= 40) hi++;
    if (mn <= 20) lo++;
  }
  const r = { hi: hi / SIMS, lo: lo / SIMS };
  statCache.set(p, r);
  return r;
}
const band = (p: number): [number, number] => {
  const q = p / 100;
  const h = 1.96 * Math.sqrt((q * (1 - q)) / N);
  return [q - h, q + h];
};
const f1 = (v: number) => `${(v * 100).toFixed(1)}%`;

type Share = { t: string; many?: boolean; few?: boolean };
// "1 fair coin in 4", "8 in 10", "fewer than 1 in 2,000"
const share = (f: number, noun?: string): Share => {
  const n = noun ? ` ${noun}` : "";
  if (f >= 0.95) return { t: `${Math.min(99, Math.round(f * 100))}${n}${noun ? "s" : ""} in 100`, many: true };
  if (f >= 0.5) return { t: `${Math.round(f * 10)}${n}${noun ? "s" : ""} in 10`, many: true };
  if (f < 1 / SIMS) return { t: `fewer than 1${n} in 2,000`, few: true };
  return { t: `1${n} in ${Math.round(1 / f)}` };
};
const aboutText = (s: Share) => (s.few ? s.t.charAt(0).toUpperCase() + s.t.slice(1) : s.t);
const has = (s: Share) => (s.many ? "have" : "has");

function Readout({ p }: { p: number }) {
  const st = stats(p);
  const [b0, b1] = band(p);
  const lead = (s: Share) => (
    <>
      {s.few ? "" : "About "}
      <strong>{aboutText(s)}</strong>
    </>
  );
  if (p === 50) {
    const h = share(st.hi, "fair coin");
    const l = share(st.lo);
    return (
      <>
        {lead(h)} {has(h)} a 60-day stretch at 66% or better somewhere in 522 days. {l.few ? "" : "About "}
        {aboutText(l)} {has(l)} one at 34% or worse. Over all 522 days a fair coin lands between {f1(b0)} and {f1(b1)}.
        The model: 49.81%.
      </>
    );
  }
  const h = share(st.hi);
  const who = p > 50 ? `A coin with a real ${p}% edge` : `A coin that is right ${p}% of the time`;
  const out = MODEL < b0 || MODEL > b1;
  return (
    <>
      {lead(h)} of these coins {has(h)} a 60-day stretch at 66% or better. {who} finishes between {f1(b0)} and {f1(b1)}.{" "}
      {out
        ? `The model’s 49.81% is outside that. ${p > 50 ? "An edge that size would have shown." : "A flaw that size would have shown too."}`
        : "The model’s 49.81% sits inside that, so 522 days can’t tell the two apart."}
    </>
  );
}

/* ---------- coins: fixed uniforms per coin, thresholded by the rate */
type Coin = { u: Float32Array };
function rolling(u: Float32Array, p: number) {
  const q = p / 100;
  const out = new Float32Array(N - WIN + 1);
  let s = 0;
  for (let i = 0; i < N; i++) {
    s += u[i] < q ? 1 : 0;
    if (i >= WIN) s -= u[i - WIN] < q ? 1 : 0;
    if (i >= WIN - 1) out[i - WIN + 1] = s / WIN;
  }
  return out;
}
function finish(u: Float32Array, p: number) {
  const q = p / 100;
  let s = 0;
  for (let i = 0; i < N; i++) s += u[i] < q ? 1 : 0;
  return s / N;
}

export function CoinTest() {
  const [p, setP] = useState(50);
  const [coins, setCoins] = useState<Coin[]>([]);
  const [flips, setFlips] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const [kbd, setKbd] = useState(false);
  const [seed0] = useState(() => (Math.random() * 2147483647) | 0);
  const flipRef = useRef<HTMLButtonElement>(null);
  const { parentRef, width } = useParentSize<HTMLDivElement>({ debounceTime: 0 });

  const flip = (n: number) => {
    const fresh = Array.from({ length: n }, (_, j) => {
      const rnd = mulberry(seed0 + 7919 * (flips + j));
      const u = new Float32Array(N);
      for (let i = 0; i < N; i++) u[i] = rnd();
      return { u };
    });
    setFlips((f) => f + n);
    setCoins((c) => [...c, ...fresh].slice(-KEEP));
  };

  const drawn = useMemo(() => coins.slice(-MAX_DRAWN).map((c) => rolling(c.u, p)), [coins, p]);
  const tally = useMemo(() => {
    let k = 0;
    let best = 0;
    for (const c of coins) {
      const r = rolling(c.u, p);
      let pk = 0;
      for (let i = 0; i < r.length; i++) if (r[i] > pk) pk = r[i];
      if (pk >= HIT) k++;
      if (pk > best) best = pk;
    }
    return { k, best, last: coins.length ? finish(coins[coins.length - 1].u, p) : null };
  }, [coins, p]);

  /* geometry */
  const plotW = Math.max(0, width - M.l - M.r);
  const right = M.l + plotW;
  const x = useMemo(
    () => scaleLinear<number>({ domain: [2024, DAY_YEARS[N - 1]], range: [M.l, M.l + plotW] }),
    [plotW]
  );
  const y = useMemo(() => scaleLinear<number>({ domain: [Y_MIN, Y_MAX], range: [H - M.b, M.t] }), []);
  const [b0, b1] = band(p);
  const coinIdx = useMemo(() => Array.from({ length: N - WIN + 1 }, (_, i) => i), []);
  const small = width < 520;

  /* crosshair */
  const dayAt = (px: number) => {
    const yr = x.invert(px);
    let best = WIN - 1;
    for (let d = WIN - 1; d < N; d++) if (Math.abs(DAY_YEARS[d] - yr) < Math.abs(DAY_YEARS[best] - yr)) best = d;
    return best;
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    if (px < M.l - 4 || px > right + 4) return setHover(null);
    setKbd(false);
    setHover(dayAt(px));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    setKbd(true);
    setHover((h) => {
      if (e.key === "Home") return WIN - 1;
      if (e.key === "End" || h === null) return N - 1;
      const step = e.shiftKey ? 10 : 1;
      return Math.min(N - 1, Math.max(WIN - 1, h + (e.key === "ArrowRight" ? step : -step)));
    });
  };
  const modelAt = (d: number) => (d >= ACC_FIRST_DAY ? accuracyRows[d - ACC_FIRST_DAY]?.accuracy ?? null : null);
  const newest = drawn.at(-1);

  return (
    <div id="coin" className="my-12 scroll-mt-24">
      <p className="type-lede max-w-measure">
        Was 66% ever evidence? Flip a {p}% coin 522 times and track its 60-day hit rate, the way we tracked the model.
        <FootnoteRef n={8} note={note(8)} />
      </p>
      <p className="mt-4 max-w-measure" aria-live="polite">
        <Readout p={p} />
      </p>

      <figure className="mt-8">
        <SliderField
          className="max-w-sm"
          label="The coin’s hit rate"
          valueText={p === 50 ? "50%, a fair coin" : `${p}%`}
          min={40}
          max={60}
          step={1}
          value={[p]}
          onValueChange={([v]) => setP(v)}
          minLabel="40%"
          maxLabel="60%"
        />

        {/* Read-out row: announced only while the keyboard drives it */}
        <div className="mt-6 flex min-h-6 flex-wrap items-baseline gap-x-4 gap-y-0.5 type-caption tabular" aria-live={kbd ? "polite" : "off"}>
          {hover === null ? (
            <span className="text-subtle">Point at the chart, or focus it and use the arrow keys, to read a day.</span>
          ) : (
            <>
              <span className="text-subtle">{formatDate(DAY_DATES[hover])}</span>
              {modelAt(hover) !== null && (
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="inline-block h-[3px] w-4" style={{ background: "var(--data-neutral)" }} />
                  The model <span className="font-semibold">{f1(modelAt(hover)!)}</span>
                </span>
              )}
              {newest && (
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="inline-block h-0.5 w-4" style={{ background: "var(--series-3)" }} />
                  Latest coin <span className="font-semibold">{f1(newest[hover - WIN + 1])}</span>
                </span>
              )}
            </>
          )}
        </div>

        <div
          ref={parentRef}
          tabIndex={0}
          role="group"
          aria-label={`Fig. 4. The model's rolling 60-day accuracy over the 522 holdout days, which peaks near 66% in mid-2024 and falls to about 33% by late 2024, drawn against ${coins.length === 0 ? "no simulated coins yet" : `the rolling hit rates of ${Math.min(coins.length, MAX_DRAWN)} simulated ${p}% coins`}, with the range where 95% of such coins finish over all 522 days and the model's 49.81% marked at the right. With this chart focused, the left and right arrow keys step through the days.`}
          className="relative mt-2 touch-pan-y rounded-sm select-none"
          style={{ height: H, cursor: "crosshair" }}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          onKeyDown={onKey}
          onBlur={() => {
            setHover(null);
            setKbd(false);
          }}
        >
          {width > 0 && (
            <svg width={width} height={H} aria-hidden className="absolute inset-0 overflow-visible">
              <GridRows scale={y} left={M.l} width={plotW} tickValues={[0.2, 0.3, 0.4, 0.6, 0.7, 0.8]} stroke="var(--grid)" />
              <LineSubject orientation="horizontal" y={y(0.5)} min={M.l} max={right} stroke="var(--annotation)" strokeDasharray="4 4" strokeWidth={1} />
              {[0.66, 0.34].map((v) => (
                <LineSubject key={v} orientation="horizontal" y={y(v)} min={M.l} max={right} stroke="var(--border-strong)" strokeDasharray="2 4" strokeWidth={1} />
              ))}
              <Text x={M.l + 6} y={y(0.66) - 4} verticalAnchor="end" {...TICK_TEXT} className="fill-muted-foreground type-caption tabular">
                66%
              </Text>
              <Text x={M.l + 6} y={y(0.34) + 4} verticalAnchor="start" {...TICK_TEXT} className="fill-muted-foreground type-caption tabular">
                34%
              </Text>
              <AxisLeft
                scale={y}
                left={M.l}
                tickValues={[0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]}
                tickFormat={(v) => `${Math.round(Number(v) * 100)}%`}
                hideTicks
                stroke="var(--border-strong)"
                tickLabelProps={{ ...TICK_TEXT, dx: -8, dy: "0.32em", textAnchor: "end" }}
              />
              <AxisBottom
                scale={x}
                top={H - M.b}
                tickValues={[2024, 2025, 2026]}
                tickFormat={(v) => String(v)}
                stroke="var(--border-strong)"
                tickStroke="var(--border-strong)"
                tickLength={4}
                tickLabelProps={(v) => ({
                  ...TICK_TEXT,
                  dy: "0.4em",
                  textAnchor: Number(v) === 2024 ? "start" : "middle",
                })}
              />

              {drawn.map((r, i) => (
                <LinePath<number>
                  key={coins.length - drawn.length + i}
                  data={coinIdx}
                  x={(j) => x(DAY_YEARS[j + WIN - 1])}
                  y={(j) => y(r[j])}
                  stroke="var(--series-3)"
                  strokeOpacity={i === drawn.length - 1 ? 0.9 : 0.3}
                  strokeWidth={i === drawn.length - 1 ? 1.5 : 1}
                  strokeLinejoin="round"
                />
              ))}
              <LinePath
                data={accuracyRows as AccuracyRow[]}
                x={(r) => x(r.year)}
                y={(r) => y(r.accuracy)}
                stroke="var(--data-neutral)"
                strokeWidth={2.5}
                strokeLinejoin="round"
              />

              {/* Right edge: where 95% of such coins finish over all 522 days, and the model's 49.81% */}
              <Bar
                x={right + 12}
                width={10}
                y={y(b1)}
                height={y(b0) - y(b1)}
                fill="var(--series-3)"
                fillOpacity={0.22}
                stroke="var(--series-3)"
                strokeWidth={1}
              />
              <Text x={right + 17} y={y(b1) - 6} textAnchor="middle" verticalAnchor="end" {...TICK_TEXT}>
                522d
              </Text>
              <Line from={{ x: right + 8, y: y(MODEL) }} to={{ x: right + 26, y: y(MODEL) }} stroke="var(--data-neutral)" strokeWidth={2.5} />
              <Text x={right + 30} y={y(MODEL)} verticalAnchor="middle" {...TICK_TEXT} className="fill-foreground type-caption tabular">
                {small ? "49.8" : "49.81%"}
              </Text>

              {hover !== null && (
                <g>
                  <Line from={{ x: x(DAY_YEARS[hover]), y: M.t }} to={{ x: x(DAY_YEARS[hover]), y: H - M.b }} stroke="var(--border-strong)" />
                  {modelAt(hover) !== null && (
                    <circle cx={x(DAY_YEARS[hover])} cy={y(modelAt(hover)!)} r={3.5} fill="var(--background)" stroke="var(--data-neutral)" strokeWidth={2} />
                  )}
                  {newest && (
                    <circle cx={x(DAY_YEARS[hover])} cy={y(newest[hover - WIN + 1])} r={3} fill="var(--background)" stroke="var(--series-3)" strokeWidth={2} />
                  )}
                </g>
              )}
            </svg>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button ref={flipRef} onClick={() => flip(1)}>
            Flip a coin
          </Button>
          <Button variant="outline" onClick={() => flip(10)}>
            Flip 10
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setCoins([]);
              setFlips(0);
              setHover(null);
              flipRef.current?.focus();
            }}
            disabled={flips === 0}
          >
            Clear
          </Button>
          <p className={cn("type-small text-muted-foreground tabular")} aria-live="polite">
            {flips === 0
              ? "No coins flipped yet."
              : `${flips.toLocaleString("en-US")} ${flips === 1 ? "coin" : "coins"} flipped, ${tally.k.toLocaleString("en-US")} touched 66%, best stretch ${Math.round(tally.best * 100)}%.${tally.last !== null ? ` The last one finished at ${f1(tally.last)}.` : ""}${flips > MAX_DRAWN ? ` The chart shows the last ${MAX_DRAWN}.` : ""}`}
          </p>
        </div>

        <ul aria-label="Legend" className="mt-4 flex flex-wrap gap-x-4 gap-y-1 type-caption">
          <li className="inline-flex items-center gap-2">
            <span aria-hidden className="h-0 w-4 border-t-[3px]" style={{ borderColor: "var(--data-neutral)" }} />
            The model
          </li>
          <li className="inline-flex items-center gap-2">
            <span aria-hidden className="h-0 w-4 border-t-2" style={{ borderColor: "var(--series-3)" }} />
            Your coins
          </li>
          <li className="inline-flex items-center gap-2">
            <span aria-hidden className="h-0 w-4 border-t border-dotted border-strong" />
            66% and 34%, the stretches the read-out counts
          </li>
          <li className="inline-flex items-center gap-2">
            <span aria-hidden className="size-2.5 border border-current" style={{ color: "var(--series-3)", background: "color-mix(in srgb, var(--series-3) 22%, transparent)" }} />
            Where 95% of such coins finish over all 522 days
          </li>
        </ul>

        <figcaption className="mt-4 max-w-caption type-caption">
          <span className="font-semibold">Fig. 4. </span>
          The model’s rolling 60-day accuracy (heavy line) against coins you flip.
          <span className="mt-1 block text-muted-foreground">Coins are simulated in your browser.</span>
        </figcaption>
      </figure>
    </div>
  );
}
