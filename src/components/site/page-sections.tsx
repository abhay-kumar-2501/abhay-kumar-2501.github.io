"use client";

import { useRef, useState, type MouseEvent } from "react";
import { ListBullets } from "@phosphor-icons/react";
import { useMediaQuery } from "usehooks-ts";

import { jumpTo } from "@/components/site/hash-links";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { IconTooltip } from "@/components/ui/tooltip";
import { CASES } from "@/lib/site";
import { cn } from "@/lib/utils";

export type PageSection = { id: string; title: string };

/** A pathname without its trailing slash ("/work/" -> "/work"; "/" stays). */
export const trimSlash = (p: string) => (p.length > 1 ? p.replace(/\/$/, "") : p);

/** The long pages that get a "Go to a section" list: the case studies. Decided from the path alone, so the
 *  control is in the server HTML and nothing appears or shifts after hydration. */
export function hasSections(pathname: string): boolean {
  const path = trimSlash(pathname);
  return CASES.some((c) => c.href === path);
}

/**
 * The page's sections, read from the rendered page when a list opens: every h2 in <main> with an id. The link
 * goes to the section the heading labels (its `id`, the anchor other links use) or, failing that, to the heading.
 */
export function readSections(): PageSection[] {
  const main = document.getElementById("main");
  if (!main) return [];
  return Array.from(main.querySelectorAll<HTMLHeadingElement>("h2[id]")).flatMap((h) => {
    const title = h.textContent?.trim();
    if (!title) return [];
    const section = h.closest<HTMLElement>("section[id]");
    const id = section && section.getAttribute("aria-labelledby") === h.id ? section.id : h.id;
    return [{ id, title }];
  });
}

/** Click handler for a section link: modified clicks keep the browser's behaviour (new tab, copy link); a plain
 *  click or Enter closes the list, then jumps (push #id, scroll, focus the section) through jumpTo. */
function onSectionClick(e: MouseEvent<HTMLAnchorElement>, id: string, close: (jumped: boolean) => void) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
    close(false);
    return;
  }
  e.preventDefault();
  close(true);
  jumpTo(id);
}

const row =
  "flex items-center rounded-sm px-3 type-small text-muted-foreground transition-colors duration-120 ease-out hover:bg-accent hover:text-foreground";

/**
 * From 1024px on a case study: a quiet icon button just right of the nav pill (positioned outside it, so the pill
 * keeps its size and its centre) that opens a short list of the page's sections in a popover (fade only). Choosing
 * one jumps to it as an in-page link does and focus lands on the section; Escape or an outside click returns focus
 * to the button.
 */
export function SectionsButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [sections, setSections] = useState<PageSection[]>([]);
  const jumped = useRef(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const onOpenChange = (next: boolean) => {
    if (next) setSections(readSections());
    setOpen(next);
  };
  const close = (didJump: boolean) => {
    jumped.current = didJump;
    setOpen(false);
  };

  // Below 1024px the button is hidden (the phone card has its own list from 767px down): close the list then.
  // (The button only shows from 1024px, so the list cannot be open before the first measure.)
  const wide = useMediaQuery("(min-width: 64rem)", { initializeWithValue: false });
  if (open && !wide) setOpen(false);

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <IconTooltip label="Go to a section">
        <PopoverTrigger asChild>
          <Button ref={triggerRef} variant="ghost" size="icon" aria-label="Go to a section" className={className}>
            <ListBullets aria-hidden />
          </Button>
        </PopoverTrigger>
      </IconTooltip>
      <PopoverContent
        side="bottom"
        align="center"
        aria-label="On this page"
        className="max-w-[calc(100dvw-2rem)] min-w-56 gap-1 p-2 type-small"
        style={{ width: "max-content" }}
        onCloseAutoFocus={(e) => {
          // After a jump, focus stays on the section it landed on; if the button has been hidden (the window
          // narrowed), focus goes to <main> rather than <body>.
          const didJump = jumped.current;
          jumped.current = false;
          if (didJump) e.preventDefault();
          else if (!triggerRef.current?.getClientRects().length) {
            e.preventDefault();
            document.getElementById("main")?.focus({ preventScroll: true });
          }
        }}
      >
        <p className="px-3 pt-1 type-caption text-subtle">On this page</p>
        <SectionLinks sections={sections} close={close} />
      </PopoverContent>
    </Popover>
  );
}

/** The list itself: 36px rows in the desktop popover, 44px touch rows in the phone card. */
export function SectionLinks({
  sections,
  close,
  touch = false,
  id,
  className,
}: {
  sections: PageSection[];
  close: (jumped: boolean) => void;
  touch?: boolean;
  id?: string;
  className?: string;
}) {
  return (
    <nav id={id} aria-label="On this page" className={className}>
      <ul>
        {sections.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              onClick={(e) => onSectionClick(e, s.id, close)}
              className={cn(row, touch ? "min-h-11 py-2" : "min-h-9 py-1.5")}
            >
              {s.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
