"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { LinearGradient } from "@visx/gradient";
import { scaleLog } from "@visx/scale";
import { Bar } from "@visx/shape";
import { bisectRight } from "@visx/vendor/d3-array";
import { clamp } from "es-toolkit";

import { cn } from "@/lib/utils";

import { VH, Y_DOMAIN, firstFan } from "./fan-geometry";
import { fanStore } from "./fan-store";
import type { FanView } from "./fan-view";
import { useFanState, useHydrated } from "./use-fan-view";

/**
 * The density bar beside the hero fan's 20-year edge: where every run so far ended (the 10,000 the page starts
 * from plus each one finished since), on the fan's own log scale.
 *
 * - Picture: a vertical @visx/gradient in ink whose opacity at each level is the share of runs ending there (48
 *   equal log bins, the densest at 0.85; linear, so darkness is proportional to share) on a soft `--grid` track, no
 *   frame. It is in the server HTML (from the same seeded pool), then updates on each landing.
 * - Reading: 14 bands with plain dollar edges ($0.25 to $24; the first and last are open, so every run is in one).
 *   Hover (mouse, pen), a tap, or focus and Up/Down (Home/End) read a band: its outline in ink, the drawn runs that
 *   ended in it over the fan, and a small reading in a 6px-radius tooltip that fades in over 150ms. A click or a tap
 *   keeps the band; Escape, blur, a press elsewhere or another click on it lets it go. The bar is a vertical
 *   `role="slider"` whose value text is the reading, so screen readers announce it politely as it changes.
 */

const EDGES = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24] as const;
/** Band i holds endings in [lo(i), hi(i)); band 0 is everything under $0.25, the last everything from $24. */
const BANDS = EDGES.length + 1;
const lo = (i: number) => (i === 0 ? 0 : EDGES[i - 1]);
const hi = (i: number) => (i === BANDS - 1 ? Infinity : EDGES[i]);
const FINE = 48;

const yUnits = scaleLog<number>({ domain: Y_DOMAIN, range: [VH, 0], clamp: true });
const yPercent = scaleLog<number>({ domain: Y_DOMAIN, range: [100, 0], clamp: true });
const money = (v: number) => (v < 1 ? `$${v.toFixed(2)}` : `$${v}`);
const count = (n: number) => n.toLocaleString("en-US");

function describe(i: number, n: number, total: number) {
  const runs = `${count(n)} of ${count(total)} runs`;
  if (i === 0) return `${runs} ended under ${money(EDGES[0])}.`;
  if (i === BANDS - 1) return `${runs} ended at ${money(EDGES.at(-1)!)} or more.`;
  return `${runs} ended between ${money(lo(i))} and ${money(hi(i))}.`;
}

/** Counts per reading band and per fine bin of the first `n` endings in `pool`. */
function tally(pool: Float64Array, n: number) {
  const bands = new Array<number>(BANDS).fill(0);
  const fine = new Array<number>(FINE).fill(0);
  const [d0, d1] = Y_DOMAIN.map(Math.log);
  for (let r = 0; r < n; r++) {
    const v = pool[r];
    bands[bisectRight(EDGES, v)] += 1;
    const f = Math.floor(((Math.log(v) - d0) / (d1 - d0)) * FINE);
    if (f >= 0 && f < FINE) fine[f] += 1;
  }
  return { bands, fine, total: n };
}

export function FanDensityBar({ view }: { view: RefObject<FanView | null> }) {
  const hydrated = useHydrated();
  const { version } = useFanState();
  const gradientId = useId();
  const [band, setBand] = useState<number | null>(null);
  const [kept, setKept] = useState(false);
  /** The visitor's own inputs; the spoken value text changes only with one (a landing every 20s must not re-announce). */
  const [inputs, setInputs] = useState(0);
  /** Room for the tooltip between the bar and the left edge of the viewport (8px margin each side). */
  const [room, setRoom] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);

  // The server and the first client render count the seeded pool; after hydration, the live store.
  const { bands, fine, total } = useMemo(() => {
    if (!hydrated) {
      const { endings } = firstFan();
      return tally(endings, endings.length);
    }
    const store = fanStore();
    return tally(store.pool, store.poolSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` bumps on each landing
  }, [hydrated, version]);
  const max = Math.max(1, ...fine);

  // The runs of the band over the fan.
  useEffect(() => {
    view.current?.setBand(band === null ? null : { lo: lo(band), hi: hi(band) });
  }, [band, view]);

  // A kept band lets go on a press anywhere else.
  useEffect(() => {
    if (!kept) return;
    const away = (e: globalThis.PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) {
        setKept(false);
        setBand(null);
      }
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [kept]);

  const bandAt = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const v = yPercent.invert(((e.clientY - box.top) / box.height) * 100);
    return clamp(bisectRight(EDGES, v), 0, BANDS - 1);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (kept || (e.pointerType !== "mouse" && e.pointerType !== "pen")) return;
    setBand(bandAt(e));
  };
  const onLeave = () => {
    if (!kept) setBand(null);
  };
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const b = bandAt(e);
    if (kept && b === band) {
      setKept(false);
      if (e.pointerType !== "mouse") setBand(null);
      return;
    }
    setInputs((n) => n + 1);
    setBand(b);
    setKept(true);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    setInputs((n) => n + 1);
    const from = band ?? bisectRight(EDGES, 4);
    const next: Record<string, number> = { ArrowUp: from + 1, ArrowDown: from - 1, ArrowRight: from + 1, ArrowLeft: from - 1, Home: 0, End: BANDS - 1 };
    if (e.key in next) setBand(clamp(next[e.key], 0, BANDS - 1));
    else if (e.key === "Escape") {
      setBand(null);
      setKept(false);
    } else return;
    e.preventDefault();
  };

  const reading = band === null ? "" : describe(band, bands[band], total);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- read only on an input, never on a landing
  const spoken = useMemo(() => reading || `Use the arrow keys to read a band.`, [band, inputs]);

  // The tooltip sits left of the bar: wrap it inside the room there, so it never leaves the viewport.
  useEffect(() => {
    if (band === null || !root.current) return;
    const fit = () => setRoom(Math.max(96, root.current!.getBoundingClientRect().left - 16));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [band]);
  // Stops from the top of the bar (high values) down.
  const stops = fine
    .map((n, f) => ({ offset: 1 - (f + 0.5) / FINE, opacity: (0.85 * n) / max }))
    .reverse();
  const bandTop = band === null ? 0 : yUnits(Math.min(hi(band), Y_DOMAIN[1]));
  const bandBottom = band === null ? 0 : yUnits(Math.max(lo(band), Y_DOMAIN[0]));
  const centre = band === null ? 50 : ((bandTop + bandBottom) / 2 / VH) * 100;

  return (
    <div ref={root} className="absolute inset-y-0 right-0 w-[var(--strip)]" data-print="hide">
      <div
        role="slider"
        tabIndex={0}
        aria-orientation="vertical"
        aria-label="Where every run so far ended"
        aria-valuemin={0}
        aria-valuemax={BANDS - 1}
        aria-valuenow={band ?? undefined}
        aria-valuetext={spoken}
        className="absolute inset-y-0 right-0 w-full cursor-default touch-pan-y pointer-coarse:w-11"
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        onPointerUp={onUp}
        onKeyDown={onKey}
        onFocus={() => band === null && setBand(bisectRight(EDGES, 4))}
        onBlur={() => {
          if (!kept) setBand(null);
        }}
      >
        <svg
          viewBox={`0 0 1 ${VH}`}
          preserveAspectRatio="none"
          aria-hidden
          className="absolute inset-y-0 right-0 h-full w-2 overflow-visible sm:w-3 [&_rect]:[vector-effect:non-scaling-stroke]"
        >
          <LinearGradient id={gradientId} vertical>
            {stops.map((s, i) => (
              <stop key={i} offset={s.offset.toFixed(4)} stopColor="var(--foreground)" stopOpacity={s.opacity.toFixed(3)} />
            ))}
          </LinearGradient>
          {/* A soft track, no frame: the bar reads as part of the chart. */}
          <Bar x={0} y={0} width={1} height={VH} fill="var(--grid)" />
          <Bar x={0} y={0} width={1} height={VH} fill={`url(#${gradientId})`} />
          {band !== null && (
            <Bar x={0} y={bandTop} width={1} height={bandBottom - bandTop} fill="none" stroke="var(--foreground)" strokeWidth={1} />
          )}
        </svg>
      </div>
      <p
        aria-hidden
        className={cn(
          "pointer-events-none absolute right-[calc(100%+8px)] w-max max-w-[22rem] -translate-y-1/2 rounded-lg border border-border bg-raised px-2 py-1 type-caption text-foreground tabular shadow-float transition-opacity",
          band === null ? "opacity-0 duration-100" : "opacity-100 duration-150",
        )}
        style={{ top: `${centre}%`, maxWidth: room === null ? undefined : Math.min(room, 352) }}
      >
        {reading}
      </p>
    </div>
  );
}
