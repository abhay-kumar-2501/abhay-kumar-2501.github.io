/**
 * The header pill's motion, all of it (nav-pill.tsx only calls these): the desktop chip's slide and the phone
 * menu card's grow and shrink. Web Animations API, so every animation can be interrupted: a new input reads where
 * the element is on screen and goes on from there, never snapping to an end or queueing. Nothing runs under
 * prefers-reduced-motion.
 */

/** A strong ease-out: the chip slide and the card opening. */
const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
/** Accelerating: the card closing. */
const EASE_IN = "cubic-bezier(0.4, 0, 1, 1)";

/** Desktop chip: slides to the new segment. */
const SLIDE_MS = 200;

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
