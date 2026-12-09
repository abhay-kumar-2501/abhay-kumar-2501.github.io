"use client";

import { useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { fnId, fnRefId } from "@/components/content/footnote-ids";

/**
 * Footnote marker: a superscript numeral in green at the fixed caption size (no pill) inside a 24x24 hit area. It is a real
 * anchor to the note in <FootnoteList>, so it works without JS; with JS a click opens a popover with the note and
 * "Go to note". Pass the same note text you give the list.
 * `...lost to buy and hold<FootnoteRef n={1} note="Total return, dividends reinvested." />.`
 */
export function FootnoteRef({ n, note, prefix }: { n: number; note: ReactNode; prefix?: string }) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLAnchorElement>(null);
  const goingToNote = useRef(false);
  const target = fnId(n, prefix);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <sup className="relative top-[-0.1em] align-super type-caption leading-none">
          <a
            ref={anchorRef}
            id={fnRefId(n, prefix)}
            href={`#${target}`}
            aria-label={`Note ${n}`}
            aria-expanded={open}
            aria-haspopup="dialog"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              setOpen((o) => !o);
            }}
            className="relative -mx-0.5 inline-block rounded-[2px] px-0.5 font-semibold text-primary no-underline after:absolute after:top-1/2 after:left-1/2 after:size-6 after:-translate-x-1/2 after:-translate-y-1/2 hover:underline"
          >
            {n}
          </a>
        </sup>
      </PopoverAnchor>
      <PopoverContent
        side="top"
        onInteractOutside={(e) => {
          if (anchorRef.current?.contains(e.target as Node)) e.preventDefault();
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          if (goingToNote.current) {
            goingToNote.current = false;
            document.getElementById(target)?.focus({ preventScroll: true });
          } else {
            anchorRef.current?.focus();
          }
        }}
      >
        <p>
          <span className="mr-1 font-semibold tabular">{n}.</span>
          {note}
        </p>
        <div>
          <Button variant="ghost" asChild className="-ml-1">
            <a
              href={`#${target}`}
              onClick={() => {
                goingToNote.current = true;
                setOpen(false);
              }}
            >
              Go to note
            </a>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
