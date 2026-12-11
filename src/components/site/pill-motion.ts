/**
 * The header's motion, all of it (nav-pill.tsx and header-parts.tsx only call these), and the page change's
 * timings: the desktop chip's slide, the phone menu card's grow and shrink, the fade of the wordmark and the header
 * "Résumé (PDF)" link on Home, and the values the page transition's CSS reads (PAGE_MOTION_VARS, set on <html> by
 * the root layout). Web Animations API, so every animation can be interrupted: a new input reads where the element
 * is on screen and goes on from there, never snapping to an end or queueing. Nothing runs under
 * prefers-reduced-motion.
 */
import type { CSSProperties } from "react";

/** A strong ease-out: the chip slide and the card opening. */
const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
/** Accelerating: the card closing. */
const EASE_IN = "cubic-bezier(0.4, 0, 1, 1)";

/**
 * The page change (globals.css, MOTION). Along the pill (Home, Work, Experience, About) it is a shared-axis move:
 * the old <main> fades out over `out` (EASE_IN), moving `shift` px against the direction of travel; the new one
 * fades in over `in` (EASE_OUT) from `shift` px on the travel side, starting at `inDelay`. Any other link keeps the
 * plain cross-fade (`fadeOut`, `fadeIn` after `fadeDelay`).
 */
const PAGE = { out: 140, in: 260, inDelay: 60, shift: 12, fadeOut: 120, fadeIn: 160, fadeDelay: 40 } as const;

/** The page timings as CSS custom properties, for the view-transition rules in globals.css. */
export const PAGE_MOTION_VARS = {
  "--page-out": `${PAGE.out}ms`,
  "--page-in": `${PAGE.in}ms`,
  "--page-in-delay": `${PAGE.inDelay}ms`,
  "--page-shift": `${PAGE.shift}px`,
  "--page-ease-in": EASE_IN,
  "--page-ease-out": EASE_OUT,
  "--page-fade-out": `${PAGE.fadeOut}ms`,
  "--page-fade-in": `${PAGE.fadeIn}ms`,
  "--page-fade-delay": `${PAGE.fadeDelay}ms`,
} as CSSProperties;

/**
 * The transition type for a link along the pill, from the page at `from` to the page at `to` (indexes in
 * NAV_ITEMS: Home 0, Work 1, Experience 2, About 3): "nav-forward" to the right, "nav-back" to the left. No type
 * (the plain fade) off the pill (the colophon, the 404) or to the same item.
 */
export function navTransition(from: number, to: number): string[] | undefined {
  if (from < 0 || to < 0 || from === to) return undefined;
  return [to > from ? "nav-forward" : "nav-back"];
}

/** Desktop chip: slides to the new segment, on the page change's incoming time, so chip and page arrive together. */
const SLIDE_MS = PAGE.in;

/** Phone card, opening: clip to the full card, surface fade, body fade (after a delay), caret turning up. */
const OPEN = { clip: 240, surface: 90, body: 160, bodyDelay: 80, caret: 180 } as const;
/** Phone card, closing: clip back to the pill (the surface fades over its second half), body fade. */
const CLOSE = { clip: 140, body: 80 } as const;
/** Exported for the CSS hold that keeps the closing card mounted (see nav-pill.tsx): never shorter than the close. */
export const CLOSE_MS = CLOSE.clip;

/** The open card's clip radius, inside its 8px corner. */
const CARD_RADIUS = 8;
/** The card's top edge sits 1px (its border) above the pill's. */
const CARD_BORDER = 1;

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** A segment's box along the pill (offsetLeft and offsetWidth). */
type Box = { left: number; width: number };
export type Slide = { anim: Animation; from: Box; to: Box };

const box = (el: HTMLElement): Box => ({ left: el.offsetLeft, width: el.offsetWidth });

/**
 * FLIP the chip (now inside segment `to`) over from segment `from`, or, if `last` is still running, from where
 * that slide has it on screen (read from its eased progress; its chip element is gone by now). Cancels `last`.
 */
export function slideChip(from: HTMLElement | undefined, to: HTMLElement | undefined, last: Slide | null): Slide | null {
  let start: Box | undefined;
  if (last?.anim.playState === "running") {
    const p = last.anim.effect?.getComputedTiming().progress ?? 1;
    start = {
      left: last.from.left + (last.to.left - last.from.left) * p,
      width: last.from.width + (last.to.width - last.from.width) * p,
    };
  }
  last?.anim.cancel();
  const chip = to?.querySelector<HTMLElement>("[data-chip]");
  if (!from || !to || !chip || to.offsetWidth === 0 || reducedMotion()) return null;
  start ??= box(from);
  const end = box(to);
  const anim = chip.animate(
    [{ transform: `translateX(${start.left - end.left}px) scaleX(${start.width / end.width})` }, { transform: "none" }],
    { duration: SLIDE_MS, easing: EASE_OUT }
  );
  return { anim, from: start, to: end };
}

/**
 * Fade a header item (the wordmark, the header "Résumé (PDF)" link) out or in on the page change's timing: out over
 * the old page's time (EASE_IN), in over the new page's time after its delay (EASE_OUT). The resting opacity is the
 * element's own style (set by React); this only runs the change. With `last` still running it goes on from the
 * opacity on screen, in the time left for the distance left. Cancels `last`; null under reduced motion.
 */
export function fadeHeaderItem(el: HTMLElement, show: boolean, last: Animation | null): Animation | null {
  const running = last?.playState === "running";
  const from = running ? parseFloat(getComputedStyle(el).opacity) : show ? 0 : 1;
  last?.cancel();
  const to = show ? 1 : 0;
  const left = Math.abs(to - from);
  if (reducedMotion() || left < 0.01) return null;
  return show
    ? el.animate([{ opacity: from }, { opacity: 1 }], {
        duration: PAGE.in * left,
        delay: from < 0.02 ? PAGE.inDelay : 0,
        easing: EASE_OUT,
        fill: "backwards",
      })
    : el.animate([{ opacity: from }, { opacity: 0 }], { duration: PAGE.out * left, easing: EASE_IN });
}

/** The card's motion: which way it is heading, from and to how open (0 the pill, 1 the full card), its animations
 *  (the clip's first). */
export type Unfold = { open: boolean; from: number; to: number; anims: Animation[] };
export type CardParts = { card: HTMLElement; body: HTMLElement | null; caret: Element | null; trigger: HTMLElement };

/** The pill's box as a clip on the card: centred, shifted by the card's `--pill-dx` (the pill's centre minus the
 *  card's, set by NavMenu). */
function pillClip(card: HTMLElement, trigger: HTMLElement) {
  const dx = parseFloat(card.style.getPropertyValue("--pill-dx")) || 0;
  const { width: w, height: h } = trigger.getBoundingClientRect();
  return `inset(${CARD_BORDER}px calc(50% - ${dx + w / 2}px) calc(100% - ${h + CARD_BORDER}px) calc(50% + ${dx - w / 2}px) round ${h / 2}px)`;
}

/**
 * Grow the card out of the pill (`open`) or shrink it back. With `last` still in motion, it turns around from the
 * computed clip and opacities, in the time left for the distance left.
 */
export function unfold({ card, body, caret, trigger }: CardParts, open: boolean, last: Unfold | null): Unfold | null {
  if (last?.open === open) return last;
  let at = open ? 0 : 1;
  let clip: string | undefined;
  let surface = open ? "0" : "1";
  let inner = surface;
  if (last) {
    const p = last.anims[0]?.effect?.getComputedTiming().progress ?? 1;
    at = last.from + (last.to - last.from) * p;
    const style = getComputedStyle(card);
    if (style.clipPath !== "none") clip = style.clipPath;
    surface = style.opacity;
    if (body) inner = getComputedStyle(body).opacity;
    for (const a of last.anims) a.cancel();
  }
  if (reducedMotion()) return null;
  const pill = pillClip(card, trigger);
  const full = `inset(0 round ${CARD_RADIUS}px)`;
  const left = open ? 1 - at : at;
  const fill = "both";
  const anims = open
    ? [
        // Not held at the end: an open card is not clipped, so its floating shadow shows.
        card.animate([{ clipPath: clip ?? pill }, { clipPath: full }], {
          duration: OPEN.clip * left,
          easing: EASE_OUT,
          fill: "backwards",
        }),
        card.animate([{ opacity: surface }, { opacity: 1 }], { duration: OPEN.surface * left, fill }),
        body?.animate([{ opacity: inner }, { opacity: 1 }], {
          duration: OPEN.body * left,
          delay: OPEN.bodyDelay * left,
          easing: "ease-out",
          fill,
        }),
      ]
    : [
        card.animate([{ clipPath: clip ?? full }, { clipPath: pill }], { duration: CLOSE.clip * left, easing: EASE_IN, fill }),
        card.animate([{ opacity: surface }, { opacity: surface, offset: 0.5 }, { opacity: 0 }], { duration: CLOSE.clip * left, fill }),
        body?.animate([{ opacity: inner }, { opacity: 0 }], { duration: CLOSE.body * left, easing: "ease-out", fill }),
      ];
  // The caret turns up only on a fresh open (reopening mid-close finds it up), and is left to finish when the card
  // turns around, so it never snaps.
  if (open && !last) caret?.animate([{ rotate: "0deg" }, { rotate: "180deg" }], { duration: OPEN.caret, easing: EASE_OUT });
  return { open, from: at, to: open ? 1 : 0, anims: anims.filter((a) => a !== undefined) };
}
