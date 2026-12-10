/**
 * Liveline canvas adapter: makes liveline@0.0.7 follow the site's type and colour rules WITHOUT patching the
 * package.
 *
 * Why: Liveline hard-codes its canvas typography (`11px "SF Mono", Menlo, …` for axis labels, a 13px mono
 * tooltip, 10–12px system fonts elsewhere) and a fixed set of rgba() greys for grid, labels, reference line and
 * crosshair. The design bans monospace, puts nothing below 13px and wants axis text in --text-subtle and
 * gridlines in --grid. None of that is reachable through props (there is an open "Custom typography" issue).
 *
 * How: Liveline draws through the canvas's one 2D context, which it fetches once with getContext("2d"). We
 * fetch the same context object first and give that single object (never the prototype, so no other canvas on
 * the page is touched) own accessor properties:
 *   - `font`: keep weight and style, raise the size to at least 13px, swap the family for the site's.
 *   - `fillStyle` / `strokeStyle`: Liveline's exact palette strings (theme.ts in the package) are mapped to the
 *     site tokens. Anything else (series colours, gradients, blended reveal colours) passes through untouched.
 *   - `setLineDash`: the grid's dotted [1, 3] dash becomes a solid 1px rule (plan: solid --grid gridlines).
 *   - `fillRect`: optionally drops the left-edge "destination-out" fade (the one destination-out rect drawn
 *     from the canvas origin), which would hide the start of a finished historical series.
 *   - `moveTo` / `lineTo`: horizontal gridlines and reference lines end at the plot's right edge, so they never
 *     run through the series' end labels in the gutter beside the plot.
 *   - `fillText`: series end labels that would overlap in one frame are pushed apart vertically, the y-axis
 *     labels sit a little further right of the end labels (faint or crowded ones are skipped while the range
 *     changes), and the empty-panel note stays inside the canvas.
 *   - `clearRect`: marks a new frame (Liveline clears the whole canvas first), for the end-label layout.
 *   - `fillText` / `stroke`: for a short settle window after mount, the y-axis labels and gridlines are drawn
 *     at their resting opacity instead of fading in (Liveline fades them in even under reduced motion).
 * Font weights are kept to the site's two: Liveline's 500 becomes 400.
 * Removing the adapter deletes the own properties and restores stock behaviour. The mapping keys are exact
 * strings from liveline 0.0.7 (the version is pinned in package.json); if a future version changes them, the
 * worst case is that the stock greys/fonts show again, never a broken chart.
 */

export type CanvasAdapterOptions = {
  /** CSS font-family list for every canvas text run. */
  fontFamily: string;
  /** Liveline palette string -> site colour. */
  colorMap: Map<string, string>;
  /** Keep Liveline's left-edge fade (live data) or drop it (finished historical series). */
  edgeFade: boolean;
  /** Smallest canvas font size in px (nothing below 13px). */
  minFontPx: number;
  /** Padding Liveline uses (all four sides), for the plot edges. */
  padding?: { top: number; right: number; bottom: number; left: number };
  /** Width Liveline reserves right of the plot for series end labels. */
  labelReserve?: number;
  /** performance.now() until which axis labels and gridlines are drawn settled (no fade-in). */
  settleUntil?: number;
  /** Series end-label texts. Labels that would overlap in a frame are pushed apart vertically. */
  endLabels?: ReadonlySet<string>;
};

/* Liveline palette strings (both modes) the adapter needs to recognise. */
const GRID_LINE = new Set(["rgba(0, 0, 0, 0.06)", "rgba(255, 255, 255, 0.06)"]);
const GRID_LABEL = new Set(["rgba(0, 0, 0, 0.35)", "rgba(255, 255, 255, 0.4)"]);
const REF_LINE = new Set(["rgba(0, 0, 0, 0.12)", "rgba(255, 255, 255, 0.15)"]);
const REF_LABEL = new Set(["rgba(0, 0, 0, 0.4)", "rgba(255, 255, 255, 0.45)"]);
/** Extra space between the series end labels and the y-axis labels (px). */
const AXIS_LABEL_GAP = 12;
/** drawReferenceLine's gap between its line and its centred label (px). */
const REF_GAP = 8;
/** drawGrid's edge fade zone (px): labels this close to the top or bottom of the plot are drawn fainter. */
const GRID_FADE_ZONE = 32;

type Tokens = {
  grid: string;
  subtle: string;
  annotation: string;
  muted: string;
  foreground: string;
  background: string;
  border: string;
  raised: string;
};

/**
 * Exact strings from liveline's resolveTheme() (dist/index.js, `src/theme.ts`) for both of its modes, mapped
 * to site tokens. Light and dark strings never collide, so one map serves both.
 */
export function livelineColorMap(t: Tokens): Map<string, string> {
  return new Map<string, string>([
    // light mode
    ["rgba(0, 0, 0, 0.06)", t.grid], // gridLine (also the time axis baseline and ticks)
    ["rgba(0, 0, 0, 0.35)", t.subtle], // gridLabel (y labels, tooltip date, empty text)
    ["rgba(0, 0, 0, 0.3)", t.subtle], // timeLabel (x labels)
    ["rgba(0, 0, 0, 0.12)", t.annotation], // refLine and crosshairLine
    ["rgba(0, 0, 0, 0.4)", t.muted], // refLabel
    ["rgba(255, 255, 255, 0.95)", t.background], // tooltipBg (text outline) and badge outer
    ["#1a1a1a", t.foreground], // tooltipText
    ["rgba(0, 0, 0, 0.08)", t.border], // tooltipBorder
    // dark mode
    ["rgba(255, 255, 255, 0.06)", t.grid],
    ["rgba(255, 255, 255, 0.4)", t.subtle],
    ["rgba(255, 255, 255, 0.35)", t.subtle],
    ["rgba(255, 255, 255, 0.15)", t.annotation], // refLine
    ["rgba(255, 255, 255, 0.2)", t.annotation], // crosshairLine
    ["rgba(255, 255, 255, 0.45)", t.muted], // refLabel
    ["rgba(30, 30, 30, 0.95)", t.background], // tooltipBg
    ["rgba(40, 40, 40, 0.95)", t.raised], // badgeOuterBg
    ["#e5e5e5", t.foreground],
    ["rgba(255, 255, 255, 0.1)", t.border],
  ]);
}

// "[style] [weight] <size>px <family...>": Liveline only ever uses px sizes.
const FONT_RE = /^\s*((?:(?:normal|italic|oblique|bold|bolder|lighter|[1-9]00)\s+)*)(\d+(?:\.\d+)?)px\s+(.+)$/;

function rewriteFont(font: string, opts: Pick<CanvasAdapterOptions, "fontFamily" | "minFontPx">): string {
  const m = FONT_RE.exec(font);
  if (!m) return font;
  const size = Math.max(Number(m[2]), opts.minFontPx);
  return `${m[1].replace(/\b500\b/, "400")}${size}px ${opts.fontFamily}`;
}

const proto = typeof CanvasRenderingContext2D !== "undefined" ? CanvasRenderingContext2D.prototype : null;

function protoAccessor(name: "font" | "fillStyle" | "strokeStyle") {
  const d = proto ? Object.getOwnPropertyDescriptor(proto, name) : undefined;
  if (!d?.get || !d.set) throw new Error(`CanvasRenderingContext2D.${name} accessor missing`);
  return d as { get: () => unknown; set: (v: unknown) => void };
}

/**
 * Install the adapter on `canvas`'s 2D context. `getOptions` is read on every assignment, so theme or font
 * changes apply on the next frame without re-installing. Returns an uninstall function.
 */
export function adaptLivelineCanvas(canvas: HTMLCanvasElement, getOptions: () => CanvasAdapterOptions): () => void {
  // Same object Liveline gets later from its own getContext("2d") (no options, so ours does not change it).
  const ctx = canvas.getContext("2d");
  if (!ctx || !proto) return () => {};
  const font = protoAccessor("font");
  const fill = protoAccessor("fillStyle");
  const stroke = protoAccessor("strokeStyle");
  const mapColor = (v: unknown) => (typeof v === "string" ? (getOptions().colorMap.get(v) ?? v) : v);
  // The Liveline strings last assigned (before mapping), and the start of the current path.
  let fillSrc: unknown = null;
  let strokeSrc: unknown = null;
  let pathStart: { x: number; y: number } | null = null;
  let horizontal = false;
  // A labelled reference line is centred over the full chart width, label reserve included, so on a narrow
  // plot its label can start left of the plot. The shift that keeps it inside, for its line and its label.
  let refShift = 0;
  const cssSize = (c: CanvasRenderingContext2D) => ({ w: c.canvas.clientWidth, h: c.canvas.clientHeight });
  const plotRight = (c: CanvasRenderingContext2D, o: CanvasAdapterOptions) =>
    o.padding ? cssSize(c).w - o.padding.right - (o.labelReserve ?? 0) : Infinity;
  const settling = (o: CanvasAdapterOptions) => !!o.settleUntil && performance.now() < o.settleUntil && !!o.padding;
  // Resting opacity of a y-axis label or gridline at height y (Liveline's own edge fade).
  const restingAlpha = (c: CanvasRenderingContext2D, o: CanvasAdapterOptions, y: number) => {
    const p = o.padding!;
    const fromEdge = Math.min(y - p.top, cssSize(c).h - p.bottom - y);
    return fromEdge >= GRID_FADE_ZONE ? 1 : fromEdge <= 0 ? 0 : fromEdge / GRID_FADE_ZONE;
  };
  const withAlpha = (c: CanvasRenderingContext2D, alpha: number, draw: () => void) => {
    const prev = c.globalAlpha;
    if (alpha > prev) c.globalAlpha = alpha;
    draw();
    c.globalAlpha = prev;
  };

  Object.defineProperty(ctx, "font", {
    configurable: true,
    get() {
      return font.get.call(this);
    },
    set(v: unknown) {
      font.set.call(this, typeof v === "string" ? rewriteFont(v, getOptions()) : v);
    },
  });
  Object.defineProperty(ctx, "fillStyle", {
    configurable: true,
    get() {
      return fill.get.call(this);
    },
    set(v: unknown) {
      fillSrc = v;
      fill.set.call(this, mapColor(v));
    },
  });
  Object.defineProperty(ctx, "strokeStyle", {
    configurable: true,
    get() {
      return stroke.get.call(this);
    },
    set(v: unknown) {
      strokeSrc = v;
      stroke.set.call(this, mapColor(v));
    },
  });
  const setLineDash = proto.setLineDash;
  const fillRect = proto.fillRect;
  const moveTo = proto.moveTo;
  const lineTo = proto.lineTo;
  const strokeFn = proto.stroke;
  const fillText = proto.fillText;
  const clearRect = proto.clearRect;
  // End labels already placed in the current frame (their baseline y), for collision avoidance.
  let placed: number[] = [];
  // y-axis labels drawn in the current frame, so a fading label never prints over a settled one.
  let axisPlaced: number[] = [];
  Object.defineProperty(ctx, "clearRect", {
    configurable: true,
    writable: true,
    value(this: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
      if (x === 0 && y === 0) {
        placed = [];
        axisPlaced = [];
      }
      return clearRect.call(this, x, y, w, h);
    },
  });
  Object.defineProperty(ctx, "moveTo", {
    configurable: true,
    writable: true,
    value(this: CanvasRenderingContext2D, x: number, y: number) {
      pathStart = { x, y };
      horizontal = false;
      return moveTo.call(this, x, y);
    },
  });
  Object.defineProperty(ctx, "lineTo", {
    configurable: true,
    writable: true,
    value(this: CanvasRenderingContext2D, x: number, y: number) {
      horizontal = !!pathStart && Math.abs(pathStart.y - y) < 0.5;
      // Gridlines, reference lines and the dashed current-value line stop at the plot edge, clear of end labels.
      const isRef = typeof strokeSrc === "string" && REF_LINE.has(strokeSrc);
      const ruled = isRef || (typeof strokeSrc === "string" && GRID_LINE.has(strokeSrc));
      if (horizontal && (ruled || this.getLineDash().length > 0)) {
        const o = getOptions();
        const right = plotRight(this, o);
        let start = pathStart!.x;
        if (isRef && o.padding && this.getLineDash().length === 0) {
          // Solid reference lines are the labelled ones: a segment up to the label, then one after it.
          if (start === o.padding.left) {
            refShift = Math.max(0, o.padding.left - (x + REF_GAP));
            if (x <= start) return;
          } else if (refShift) {
            start += refShift;
            moveTo.call(this, start, y);
          }
        }
        if (start >= right) return; // a segment wholly in the label gutter
        x = Math.min(x, right);
      }
      return lineTo.call(this, x, y);
    },
  });
  Object.defineProperty(ctx, "stroke", {
    configurable: true,
    writable: true,
    value(this: CanvasRenderingContext2D, ...args: [Path2D?]) {
      const o = getOptions();
      if (settling(o) && horizontal && pathStart && typeof strokeSrc === "string" && GRID_LINE.has(strokeSrc)) {
        const y = pathStart.y;
        return withAlpha(this, restingAlpha(this, o, y), () => strokeFn.apply(this, args as [Path2D]));
      }
      return strokeFn.apply(this, args as [Path2D]);
    },
  });
  Object.defineProperty(ctx, "fillText", {
    configurable: true,
    writable: true,
    value(this: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth?: number) {
      const o = getOptions();
      if (typeof fillSrc === "string" && REF_LABEL.has(fillSrc) && this.textAlign === "center") {
        x += refShift;
        refShift = 0;
      }
      if (o.endLabels?.has(text) && this.textAlign === "left") {
        // Liveline draws each end label at its line's tip, with no layout: move it off any label already drawn.
        const size = Number(/(\d+(?:\.\d+)?)px/.exec(this.font)?.[1] ?? 13);
        const gap = size + 3;
        for (let pass = 0; pass < placed.length; pass++) {
          const hit = placed.find((p) => Math.abs(p - y) < gap);
          if (hit === undefined) break;
          y = y >= hit ? hit + gap : hit - gap;
        }
        placed.push(y);
      }
      const gridLabel = typeof fillSrc === "string" && GRID_LABEL.has(fillSrc);
      const cssW = cssSize(this).w;
      // y-axis labels: drawn at (w - pad.right + 8, gridY + 4). Liveline's series end labels can end right at
      // that x, so the axis labels move a little further right, clear of them (the right padding has room).
      const axisLabel = gridLabel && !!o.padding && this.textAlign === "left" && x >= cssW - o.padding.right;
      // Liveline fades y-axis labels within 32px of the plot's top and bottom, so the end ticks look disabled.
      // Undo that edge fade for labels (gridlines keep it): divide it back out of the label's alpha.
      let edgeAlpha = 1;
      if (axisLabel) {
        x += AXIS_LABEL_GAP;
        edgeAlpha = restingAlpha(this, o, y - 4);
        // While the range changes, Liveline cross-fades old and new tick labels, which stacks them into an
        // unreadable column. Draw only the clearly visible ones, and never two closer than a line apart.
        const size = Number(/(\d+(?:\.\d+)?)px/.exec(this.font)?.[1] ?? 13);
        if (edgeAlpha <= 0) return;
        if (!settling(o) && this.globalAlpha / edgeAlpha < 0.5) return;
        if (axisPlaced.some((p) => Math.abs(p - y) < size + 2)) return;
        axisPlaced.push(y);
      }
      // The empty-panel note is centred on the plot; keep it inside the canvas on a narrow plot.
      if (gridLabel && this.textAlign === "center") {
        const half = this.measureText(text).width / 2;
        x = Math.max(half + 2, Math.min(x, cssW - half - 2));
      }
      const draw = () => (maxWidth === undefined ? fillText.call(this, text, x, y) : fillText.call(this, text, x, y, maxWidth));
      if (axisLabel) {
        // Settling: drawn at rest (no fade-in). Otherwise Liveline's own alpha without its edge fade.
        return withAlpha(this, settling(o) ? 1 : Math.min(1, this.globalAlpha / edgeAlpha), draw);
      }
      return draw();
    },
  });
  Object.defineProperty(ctx, "setLineDash", {
    configurable: true,
    writable: true,
    value(this: CanvasRenderingContext2D, segments: number[]) {
      const dotted = segments.length === 2 && segments[0] === 1 && segments[1] === 3;
      return setLineDash.call(this, dotted ? [] : segments);
    },
  });
  Object.defineProperty(ctx, "fillRect", {
    configurable: true,
    writable: true,
    value(this: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
      // The left-edge fade is the only destination-out rect drawn from the canvas origin.
      if (!getOptions().edgeFade && x === 0 && y === 0 && this.globalCompositeOperation === "destination-out") return;
      return fillRect.call(this, x, y, w, h);
    },
  });

  return () => {
    for (const k of ["font", "fillStyle", "strokeStyle", "setLineDash", "fillRect", "moveTo", "lineTo", "stroke", "fillText", "clearRect"]) {
      delete (ctx as unknown as Record<string, unknown>)[k];
    }
  };
}

/**
 * The site's sans stack (charts, labels), resolved from `--font-sans` on <html>. Canvas text is always drawn in
 * it, whatever family the surrounding element inherits (figures can hold serif prose).
 */
export function chartFontFamily(): string {
  if (typeof document === "undefined") return "sans-serif";
  const v = getComputedStyle(document.documentElement).getPropertyValue("--font-sans").trim();
  return v || "sans-serif";
}

/** Where the caption size steps up from 13px to 14px (Tailwind's sm). */
export const CHART_WIDE_QUERY = "(min-width: 640px)";

/** Canvas text size floor: the caption size, 14px from 640px up and 13px below. */
export const chartMinFontPx = (wide: boolean) => (wide ? 14 : 13);

let measureCtx: CanvasRenderingContext2D | null = null;

/** Width of `text` in a Liveline font string after the same rewrite (used to mirror Liveline's layout). */
export function measureLivelineText(text: string, livelineFont: string, opts: Pick<CanvasAdapterOptions, "fontFamily" | "minFontPx">) {
  if (typeof document === "undefined") return 0;
  if (!measureCtx) measureCtx = document.createElement("canvas").getContext("2d");
  if (!measureCtx) return 0;
  measureCtx.font = rewriteFont(livelineFont, opts);
  return measureCtx.measureText(text).width;
}

/** The font Liveline uses for multi-series tip labels; its width sets the plot's right-hand label reserve. */
export const LIVELINE_SERIES_LABEL_FONT = '600 10px -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';
