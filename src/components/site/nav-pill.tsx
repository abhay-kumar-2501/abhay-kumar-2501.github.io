"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CaretDown } from "@phosphor-icons/react";
import { useEventListener } from "usehooks-ts";

import { CopyEmailButton } from "@/components/site/copy-email";
import {
  hasSections,
  readSections,
  SectionLinks,
  SectionsButton,
  trimSlash,
  type PageSection,
} from "@/components/site/page-sections";
import { CLOSE_MS, navTransition, slideChip, unfold, type Slide, type Unfold } from "@/components/site/pill-motion";
import { ResumeLink } from "@/components/site/resume";
import { ThemeButton } from "@/components/site/theme";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { NAV_ITEMS, PAGES } from "@/lib/site";
import { cn } from "@/lib/utils";

/** "page" on the item's own page, "section" below it (/work/sentiment is in Work), else null. */
function currentLevel(pathname: string, href: string): "page" | "section" | null {
  const path = trimSlash(pathname);
  if (path === href) return "page";
  if (href !== "/" && path.startsWith(`${href}/`)) return "section";
  return null;
}

/** The current page's place in NAV_ITEMS (Home 0, Work 1, Experience 2, About 3; a case study is Work's), or -1
 *  off the pill (the colophon, the 404). */
export function navIndex(pathname: string): number {
  return NAV_ITEMS.findIndex((item) => currentLevel(pathname, item.href) !== null);
}

function ariaCurrent(c: "page" | "section" | null) {
  return c === "page" ? "page" : c === "section" ? "true" : undefined;
}

/** The chip that marks the current page: the page ground inset in the raised pill, with its own hairline. */
const chip = "border border-border bg-background";

/**
 * Primary navigation from 768px: a calm raised pill (bg-raised, `border-strong` edge since it is a control, fully round) centred in the header,
 * with Home, Work, Experience and About as segments. The current section sits on an inner chip (the page ground with its
 * own hairline; 4px padding, so the chip is fully round too) in ink at 600; the others are muted and turn ink on
 * hover. Each label reserves its 600 width, so the pill never changes size and never moves. On the colophon and the
 * 404 nothing is selected. On a route change from one segment to another the chip slides across (FLIP on transform
 * only, 260ms, cubic-bezier(0.22, 1, 0.36, 1), the page change's incoming time; pill-motion.ts), and a route change
 * mid-slide continues from where the chip is; never on first load, never under reduced motion. Each segment passes
 * the page change's direction (`transitionTypes`, navTransition in pill-motion.ts). Exact page:
 * aria-current="page"; a page below a segment (/work/sentiment): aria-current="true". From 1024px on a case study,
 * a quiet "Go to a section" icon button sits just right of the pill, outside it (absolutely placed, so the pill's
 * size and centre never change): see SectionsButton in page-sections.tsx.
 */
export function NavPill({ className }: { className?: string }) {
  const pathname = usePathname() ?? "/";
  const index = navIndex(pathname);
  const sections = hasSections(pathname);
  const listRef = useRef<HTMLUListElement>(null);
  const previous = useRef(index);
  const slide = useRef<Slide | null>(null);

  // A route change while the chip is still sliding (quick clicks, Back or Forward) goes on from where it is.
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = index;
    const segments = listRef.current?.querySelectorAll<HTMLElement>("[data-segment]");
    const go = segments && from !== index && from >= 0 && index >= 0;
    slide.current = slideChip(go ? segments[from] : undefined, go ? segments[index] : undefined, slide.current);
  }, [index]);

  return (
    <nav aria-label="Primary" className={cn("relative", className)}>
      <ul ref={listRef} className="flex items-center rounded-full border border-strong bg-raised p-1">
        {NAV_ITEMS.map((item, i) => {
          const current = i === index ? currentLevel(pathname, item.href) : null;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                transitionTypes={navTransition(index, i)}
                data-segment
                aria-current={ariaCurrent(current)}
                className={cn(
                  "relative flex h-8 items-center rounded-full px-4 type-small transition-colors duration-120 ease-out",
                  current ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {current && <span data-chip aria-hidden className={cn("absolute inset-0 origin-left rounded-full", chip)} />}
                {/* The 600 copy reserves the label's widest width, so the pill keeps one size on every page. */}
                <span className="relative grid justify-items-center">
                  <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">
                    {item.label}
                  </span>
                  <span className="col-start-1 row-start-1">{item.label}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {sections && (
        <SectionsButton className="absolute top-1/2 left-full ml-2 hidden -translate-y-1/2 lg:inline-flex" />
      )}
    </nav>
  );
}

/** The phone pill's label: the page you are on, or "Menu" where no page name fits (the 404). */
function pageName(pathname: string): string {
  const path = trimSlash(pathname);
  if (path === PAGES.colophon.href) return PAGES.colophon.title;
  for (const item of NAV_ITEMS) if (currentLevel(path, item.href)) return item.label;
  return "Menu";
}

/** The card's width (`w-[min(360px,calc(100dvw-2rem))]`) and the margin it keeps from the viewport's edges. */
const CARD_MAX = 360;
const EDGE = 16;

/**
 * Where the card goes: centred on the pill, but slid sideways just enough to keep 16px from the viewport's edges
 * (the pill sits at the right of the header). Returns Radix's alignOffset for align="start" (card left minus pill
 * left) and `dx`, how far the pill's centre ends up from the card's centre; the unfold clip and the top row use
 * `dx` so the card grows out of, and shrinks back into, exactly the pill.
 */
function placeCard(trigger: HTMLElement) {
  const r = trigger.getBoundingClientRect();
  const width = Math.min(CARD_MAX, window.innerWidth - 2 * EDGE);
  const centre = r.left + r.width / 2;
  const maxLeft = document.documentElement.clientWidth - EDGE - width;
  const left = Math.max(EDGE, Math.min(centre - width / 2, maxLeft));
  return { alignOffset: left - r.left, dx: centre - (left + width / 2) };
}

/** The pill and the card's top row share this box (36px tall, fully round), so the open card's top row lands on
 *  the pill pixel for pixel (sideOffset -37: the pill's height plus the card's 1px border). */
const pillBox = "inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 type-small";

const row =
  "flex h-11 items-center rounded-sm border px-3 type-small transition-colors duration-120 ease-out";

/**
 * Navigation below 768px: the pill, at the right of the header, names the page you are on (Home, Work, Experience,
 * About, Colophon; "Menu" on the 404) with a caret; its accessible name adds ", menu". Click, tap, Enter or Space
 * grows it into a card (a Radix popover that grows out of the pill and shrinks back into it, `unfold` in
 * pill-motion.ts; a tap mid-way turns it around from where it is): its top row repeats the pill in place, then
 * Home, Work, Experience and About (the current one on the same chip as the desktop pill), Résumé (PDF), on a case study "Go to a section" (a disclosure listing the
 * page's sections, page-sections.tsx), then Copy email and the theme switch. The card keeps 16px inside the
 * viewport and scrolls if it would run past the bottom. Escape, an outside tap, the top row, any link, a route
 * change and growing past 768px close it; focus returns to the pill, or to <main> when the pill is hidden by then,
 * or stays on the section a "Go to a section" link jumped to.
 */
export function NavMenu({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname() ?? "/";
  const label = pageName(pathname);

  // A route change closes the card (back, forward, a link elsewhere on the page). The card's own links close it
  // on click and note where they go: when that navigation lands, a card the reader has opened again in the
  // meantime stays open, so it can be used straight away (a page change can take a few hundred ms to commit).
  const [lastPath, setLastPath] = useState(pathname);
  const [pending, setPending] = useState<string | null>(null);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    if (pending !== null && trimSlash(pathname) === pending) setPending(null);
    else if (open) setOpen(false);
  }

  const [place, setPlace] = useState({ alignOffset: 0, dx: 0 });

  // On a case study the card has one more row, "Go to a section", a disclosure (closed each time the card opens)
  // that lists the page's sections. Choosing one closes the card and jumps there; focus stays on the section.
  const sectionsHere = hasSections(pathname);
  const [sections, setSections] = useState<PageSection[]>([]);
  const [showSections, setShowSections] = useState(false);
  const jumped = useRef(false);
  const sectionsId = useId();
  /** Before the card opens: place it on the pill, read the page's sections, close the sections list. */
  const prepare = useCallback((trigger: HTMLElement) => {
    setPlace(placeCard(trigger));
    setSections(readSections());
    setShowSections(false);
  }, []);

  const onOpenChange = (next: boolean) => {
    if (next && triggerRef.current) prepare(triggerRef.current);
    setOpen(next);
  };

  // The pill toggles the card from a native click listener, not through React's onClick: while a page change's
  // view transition runs (up to a few hundred ms after a link is followed), React does not dispatch the trigger's
  // click, so a quick tap on the pill right after navigating was lost. A native listener always runs; the state
  // update it makes commits as soon as React can. Radix's own toggle is turned off (preventDefault in onClick, which
  // its composed handler checks); Escape, outside taps and the close row still go through onOpenChange.
  useEffect(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const onClick = () => {
      if (trigger.getAttribute("aria-expanded") !== "true") prepare(trigger);
      setOpen((o) => !o);
    };
    trigger.addEventListener("click", onClick);
    return () => trigger.removeEventListener("click", onClick);
  }, [prepare]);

  // Keep the card on the pill if the viewport changes size while it is open; close it from 768px, where the pill
  // gives way to the desktop nav.
  useEventListener("resize", () => {
    if (!open) return;
    if (window.matchMedia("(min-width: 48rem)").matches) setOpen(false);
    else if (triggerRef.current) setPlace(placeCard(triggerRef.current));
  });

  // The grow and shrink (pill-motion.ts): started when the card mounts, turned around whenever `open` flips while
  // it is still mounted (opening again mid-close, or closing mid-open).
  const bodyRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const motion = useRef<Unfold | null>(null);
  const parts = useCallback((card: HTMLDivElement, trigger: HTMLElement) => {
    return { card, trigger, body: bodyRef.current, caret: card.querySelector("[data-caret]") };
  }, []);
  const setCard = useCallback(
    (card: HTMLDivElement | null) => {
      cardRef.current = card;
      // Strict Mode detaches and re-attaches refs in development: stop the first run so two never stack.
      for (const a of motion.current?.anims ?? []) a.cancel();
      const trigger = triggerRef.current;
      motion.current = card && trigger ? unfold(parts(card, trigger), true, null) : null;
    },
    [parts]
  );
  useLayoutEffect(() => {
    const card = cardRef.current;
    const trigger = triggerRef.current;
    if (card && trigger) motion.current = unfold(parts(card, trigger), open, motion.current);
  }, [open, parts]);

  const close = () => setOpen(false);
  const go = (href: string) => {
    setPending(trimSlash(pathname) === href ? null : href);
    setOpen(false);
  };
  const named = label !== "Menu";

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        ref={triggerRef}
        onClick={(e) => e.preventDefault()}
        className={cn(
          pillBox,
          // A 44px hit area (4px above and below the 36px pill; 5px from the padding box, inside the 1px border)
          // without changing its look.
          "relative border border-strong bg-raised text-foreground transition-colors duration-120 ease-out before:absolute before:inset-x-0 before:-inset-y-[5px] hover:bg-accent",
          className
        )}
      >
        {label}
        {named && <span className="sr-only">, menu</span>}
        <CaretDown aria-hidden className="size-4 shrink-0" />
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        alignOffset={place.alignOffset}
        sideOffset={-37}
        avoidCollisions={false}
        aria-label="Menu"
        ref={setCard}
        className="max-h-[calc(100dvh-2rem)] w-[min(360px,calc(100dvw-2rem))] gap-0 overflow-y-auto rounded-xl p-2 pt-0 type-small data-closed:animate-fold"
        fade={false}
        style={{ "--pill-dx": `${place.dx}px`, "--fold-ms": `${CLOSE_MS}ms` } as CSSProperties}
        onCloseAutoFocus={(e) => {
          if (jumped.current) {
            jumped.current = false;
            e.preventDefault();
            return;
          }
          const trigger = triggerRef.current;
          if (trigger && trigger.isConnected && trigger.getClientRects().length > 0) return;
          e.preventDefault();
          document.getElementById("main")?.focus({ preventScroll: true });
        }}
      >
        <div className="flex translate-x-(--pill-dx) justify-center">
          <PopoverClose className={cn(pillBox, "text-foreground transition-colors duration-120 ease-out hover:bg-accent")}>
            {label}
            <span className="sr-only">{named ? ", close menu" : " (close)"}</span>
            <CaretDown data-caret aria-hidden className="size-4 shrink-0 rotate-180" />
          </PopoverClose>
        </div>
        <div ref={bodyRef} className="mt-2">
          <nav aria-label="Primary">
            <ul>
              {NAV_ITEMS.map((item, i) => {
                const current = currentLevel(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      transitionTypes={navTransition(navIndex(pathname), i)}
                      onClick={(e) => (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey ? close() : go(item.href))}
                      aria-current={ariaCurrent(current)}
                      className={cn(
                        row,
                        current
                          ? cn(chip, "font-semibold text-foreground")
                          : "border-transparent text-muted-foreground hover:bg-accent hover:text-foreground"
                      )}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
              <li>
                <ResumeLink
                  tone="nav"
                  onClick={close}
                  className={cn(row, "border-transparent rounded-sm hover:bg-accent")}
                />
              </li>
            </ul>
          </nav>
          {sectionsHere && (
            <>
              <button
                type="button"
                aria-expanded={showSections}
                aria-controls={showSections ? sectionsId : undefined}
                onClick={() => setShowSections((s) => !s)}
                className={cn(
                  row,
                  "w-full justify-between border-transparent text-muted-foreground hover:bg-accent hover:text-foreground"
                )}
              >
                Go to a section
                <CaretDown aria-hidden className={cn("size-4 shrink-0", showSections && "rotate-180")} />
              </button>
              {showSections && (
                <SectionLinks
                  id={sectionsId}
                  sections={sections}
                  touch
                  className="pl-3"
                  close={(didJump) => {
                    jumped.current = didJump;
                    setOpen(false);
                  }}
                />
              )}
            </>
          )}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-2 pb-1">
            <CopyEmailButton showAddressOnFailure className="h-11" />
            <ThemeButton labelled className="h-11" />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
