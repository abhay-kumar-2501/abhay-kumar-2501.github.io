/** "Liveline findings": what liveline@0.0.7 does with this site's data, as verified on this page (Dec 2026). */

const items: { title: string; body: string }[] = [
  {
    title: "Time base",
    body: "Liveline's right edge is Date.now() minus a pause debt; `window` is seconds back from that. Real 2024 timestamps never appear. History works when every point is remapped onto synthetic seconds and formatTime translates back to calendar dates. Mapping is by date (not row index), so gaps keep their width.",
  },
  {
    title: "paused",
    body: "Works from mount and mid-stream: it freezes the axis after a ~0.13 s ease and snapshots the data. But resuming 'catches up': the axis scrolls through all the time spent paused. Our LivelineClock mirrors Liveline's pause and debt equations and draws each point at clock.anchor() + offset (points have a `time` getter), so pause, resume, hidden tabs and long frames never shift data against the axis. Verified: a paused chart is pixel-identical 5 s later; resume continues where it stopped; 1 s main-thread stalls do not detach the data.",
  },
  {
    title: "Growing window",
    body: "Does not work (read from the source, updateWindowTransition; not run as a demo). Every change of `window` restarts a 750 ms ease from the current value, so a window changed every frame never moves. ReplayLine uses a fixed window equal to the span (plus Liveline's 1.5% right buffer) and lets the line enter from the right, Liveline's natural look.",
  },
  {
    title: "Re-anchoring timestamps every frame",
    body: "Works for the data but not for the axis: tick positions are tied to Liveline's own clock, so ticks would slide across frozen data. Re-anchoring is only used where the axis moves anyway (during a resume catch-up, when tick labels are blanked).",
  },
  {
    title: "Hold at the end",
    body: "Set `paused` one pause-ease before the last point, then snap the playback position to the exact end once the axis stops: the last point sits on the right edge, the first on the left, nothing scrolls. Hover and keyboard read-outs then show the real dates (spot-checked: Jan 30, 2026 +47.09% / −12.95%; Apr 9, 2025 strategy −25.50%, the −41.08% trough).",
  },
  {
    title: "Multi-series",
    body: "Two or more series work with a shared y-axis and a label drawn at each tip, but badge, fill and momentum are switched off, every line is 2px (series palettes ignore lineWidth), there is no dash style, and Liveline adds DOM toggle chips above the plot (hidden; legends are ours). The tip label width shrinks the plot, which we mirror to align stacked panels.",
  },
  {
    title: "Negative values",
    body: "Fine. Change-from-$1 in percentage points, with formatValue for signed labels and a real minus sign.",
  },
  {
    title: "referenceLine",
    body: "One horizontal line. Unlabelled it is dashed 4 4 (used for the $1 and 50% lines); labelled it is solid with a centred label (used for the strategy's low). No vertical lines, markers or annotations, so the holdout split, the rules-version switches and end values are in text or DOM, not drawn.",
  },
  {
    title: "LivelineTransition",
    body: "Works as a 400 ms opacity cross-fade between keyed charts (Fig. 1 steps); the old chart unmounts ~50 ms after the fade.",
  },
  {
    title: "Fonts and colours",
    body: "No props for either; canvas text is hard-coded monospace at 10–13px and greys are fixed rgba(). Solved without patching the package: a per-canvas adapter overrides font, fillStyle, strokeStyle, setLineDash and fillRect on that one 2D context, mapping Liveline's exact palette strings to site tokens and its fonts to the site family at 13px or more. Canvas has no tabular-figures switch.",
  },
  {
    title: "Tooltip",
    body: "Interpolates between points and fades out within 80px of the newest point, so the last stretch of a held chart could never be read. Its text is moved off-canvas; the crosshair still draws, and exact row read-outs render in DOM from onHover (keyboard drives the crosshair with synthetic mouse events).",
  },
  {
    title: "Cost and accessibility",
    body: "The draw loop never idles (about one rAF per frame per chart, even when still), so canvases mount only near the viewport: with nothing in view, 0 canvases and 0 rAF callbacks per second. Liveline pauses itself on hidden tabs. It has no accessibility at all: role=\"img\", labels, a keyboard scrubber and text summaries are ours.",
  },
  {
    title: "Not used",
    body: "Smoothing: Liveline draws splines, which can overshoot slightly between sparse points (visible on the toy market, negligible on daily data). The holdout mini chart is a static SVG instead: it renders without JavaScript, costs no loop and follows the label rules exactly.",
  },
];

export function LivelineFindings() {
  return (
    <dl className="grid max-w-[72ch] gap-x-6 gap-y-4 sm:grid-cols-[12rem_1fr]">
      {items.map((it) => (
        <div key={it.title} className="contents">
          <dt className="type-small font-medium text-muted-foreground">{it.title}</dt>
          <dd className="type-body text-pretty">{it.body}</dd>
        </div>
      ))}
    </dl>
  );
}
