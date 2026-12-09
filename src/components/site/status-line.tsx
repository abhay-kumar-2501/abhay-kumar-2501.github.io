"use client";

import { useEffect, useId, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { usePathname } from "next/navigation";
import { CaretDown } from "@phosphor-icons/react";

import { TextLink } from "@/components/content/links";
import { CopyEmailButton } from "@/components/site/copy-email";
import { useOverlayHashLink } from "@/components/site/hash-links";
import { ResumeLink } from "@/components/site/resume";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LOCATION, NOW, formatMetaDate } from "@/lib/site";
import { cn } from "@/lib/utils";

const ABOUT_NOW = "/about#now";
const AS_OF = formatMetaDate(NOW.asOf);

/** The trigger and the panel's top row share this box, so the open panel's text lands on the trigger's text (the
 *  offsets -49/-9 are the panel's 8px padding plus its 1px border, plus the trigger's 40px height). */
const lineBox = "inline-flex h-10 items-center gap-1 whitespace-nowrap px-2 type-small";

function AsOf({ className }: { className?: string }) {
  return (
    <p className={cn("type-caption text-subtle", className)}>
      As of <time dateTime={NOW.asOf}>{AS_OF}</time>
    </p>
  );
}

/**
 * The status line (from 768px, after the wordmark): NOW.line in muted small text with a caret. Click, tap, Enter
 * or Space opens a Radix popover (never hover) whose top row sits exactly over the line and unfolds from it
 * (`animate-unfold`, globals.css); it closes with the usual 100ms fade. The panel lists Studying, Working on (only
 * when NOW.workingOn is set), Open to and Based in, then Copy email, Résumé (PDF) and Go to About, then
 * "As of" NOW.asOf. Escape, outside click, the top row, the two links and any route change close it; focus returns
 * to the line, or to <main> if the line is hidden by then. Go to About instead scrolls to and focuses #now, also when
 * already on /about (useOverlayHashLink). The trigger carries `data-now-as-of` so postbuild can
 * warn when NOW is old.
 */
export function StatusLine({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const pathname = usePathname();

  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    if (open) setOpen(false);
  }

  // The trigger is hidden below 768px: close rather than leave a panel pointing at nothing.
  useEffect(() => {
    if (!open) return;
    const mq = window.matchMedia("(min-width: 48rem)");
    const onChange = (e: MediaQueryListEvent) => {
      if (!e.matches) setOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [open]);

  const close = () => setOpen(false);
  const hashLink = useOverlayHashLink();
  const rows: { label: string; value: string }[] = [
    { label: "Studying", value: NOW.studying.join(", ") },
    ...(NOW.workingOn ? [{ label: "Working on", value: NOW.workingOn }] : []),
    { label: "Open to", value: NOW.openTo },
    { label: "Based in", value: LOCATION },
  ];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        ref={triggerRef}
        data-now-as-of={NOW.asOf}
        className={cn(
          lineBox,
          "group -mx-2 rounded-sm text-muted-foreground transition-colors duration-120 ease-out hover:bg-accent hover:text-foreground data-[state=open]:text-foreground",
          className
        )}
      >
        {NOW.line}
        <CaretDown aria-hidden className="size-4 shrink-0" />
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={-49}
        alignOffset={-9}
        avoidCollisions={false}
        aria-labelledby={titleId}
        className="w-[min(400px,calc(100dvw-2rem))] gap-0 p-2 type-small data-open:animate-unfold"
        onCloseAutoFocus={(e) => {
          if (hashLink.onCloseAutoFocus(e)) return;
          const trigger = triggerRef.current;
          if (trigger && trigger.isConnected && trigger.getClientRects().length > 0) return;
          e.preventDefault();
          document.getElementById("main")?.focus({ preventScroll: true });
        }}
      >
        <PopoverClose
          className={cn(
            lineBox,
            "w-full text-foreground transition-colors duration-120 ease-out hover:bg-accent"
          )}
        >
          <span id={titleId}>{NOW.line}</span>
          <span className="sr-only"> (close)</span>
          <CaretDown aria-hidden className="size-4 shrink-0 animate-caret-up" />
        </PopoverClose>
        <div className="px-2 pb-2">
          <dl className="mt-2 grid grid-cols-[6.5rem_1fr] gap-x-4 gap-y-2">
            {rows.map((row) => (
              <div key={row.label} className="contents">
                <dt className="text-muted-foreground">{row.label}</dt>
                <dd className="text-foreground">{row.value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <CopyEmailButton className="-ml-1" showAddressOnFailure />
            <ResumeLink onClick={close} />
            <TextLink
              href={ABOUT_NOW}
              onClick={(e) => {
                hashLink.onLinkClick(e);
                close();
              }}
            >
              Go to About
            </TextLink>
          </div>
          <AsOf className="mt-3" />
        </div>
      </PopoverContent>
    </Popover>
  );
}

/**
 * The Menu sheet's copy of the status line (below 768px): the line, "As of" and Go to About. No rows and no
 * unfold; the sheet is already the open state. `onNavigate` closes the sheet (also needed on /about itself).
 */
export function StatusNote({
  onNavigate,
  className,
}: {
  onNavigate?: (e: ReactMouseEvent<HTMLAnchorElement>) => void;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="type-small text-foreground">{NOW.line}</p>
      <AsOf className="mt-1" />
      <p className="mt-2 type-small">
        <TextLink href={ABOUT_NOW} onClick={onNavigate}>
          Go to About
        </TextLink>
      </p>
    </div>
  );
}
