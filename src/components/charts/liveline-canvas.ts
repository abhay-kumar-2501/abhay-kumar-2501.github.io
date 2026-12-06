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
  /** Smallest canvas font size in px (plan §4: nothing below 13px). */
  minFontPx: number;
};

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

// "[style] [weight] <size>px <family…>" — Liveline only ever uses px sizes.
const FONT_RE = /^\s*((?:(?:normal|italic|oblique|bold|bolder|lighter|[1-9]00)\s+)*)(\d+(?:\.\d+)?)px\s+(.+)$/;

export function rewriteFont(font: string, opts: Pick<CanvasAdapterOptions, "fontFamily" | "minFontPx">): string {
  const m = FONT_RE.exec(font);
  if (!m) return font;
  const size = Math.max(Number(m[2]), opts.minFontPx);
  return `${m[1]}${size}px ${opts.fontFamily}`;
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
      fill.set.call(this, mapColor(v));
    },
  });
  Object.defineProperty(ctx, "strokeStyle", {
    configurable: true,
    get() {
      return stroke.get.call(this);
    },
    set(v: unknown) {
      stroke.set.call(this, mapColor(v));
    },
  });
  const setLineDash = proto.setLineDash;
  const fillRect = proto.fillRect;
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
    for (const k of ["font", "fillStyle", "strokeStyle", "setLineDash", "fillRect"]) {
      delete (ctx as unknown as Record<string, unknown>)[k];
    }
  };
}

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
