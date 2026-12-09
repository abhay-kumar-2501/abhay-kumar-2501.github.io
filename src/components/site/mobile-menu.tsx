"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { List, X } from "@phosphor-icons/react";

import { useOverlayHashLink } from "@/components/site/hash-links";
import { NavLinks } from "@/components/site/nav-links";
import { ResumeLink } from "@/components/site/resume";
import { StatusNote } from "@/components/site/status-line";
import { ThemeButton } from "@/components/site/theme";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";

const menuButton =
  "-mr-2 inline-flex h-10 items-center gap-2 rounded-sm px-2 type-small text-foreground transition-colors duration-120 ease-out hover:bg-accent [&_svg]:size-5";

/**
 * Below 768px: a "Menu" button that opens a sheet from the top (fade only). The sheet repeats the header row
 * (wordmark left, "Close" where "Menu" was), then Work, Experience, About and Résumé (PDF), then the status
 * line's text with its "As of" date and Go to About (StatusNote), then the theme button with its text label
 * ("Dark theme" / "Light theme"). Radix traps
 * focus, closes on Esc and returns focus to the Menu button, except after Go to About, which scrolls to and focuses
 * #now once the sheet's scroll lock is gone (useOverlayHashLink). The sheet also closes on any route change
 * (links, Back/Forward) and when the viewport grows past 768px; if the Menu button is hidden by then, focus
 * goes to <main> instead of being lost.
 */
export function MobileMenu({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    if (open) setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const mq = window.matchMedia("(min-width: 48rem)");
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [open]);

  const close = () => setOpen(false);
  const hashLink = useOverlayHashLink();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger ref={triggerRef} className={cn(menuButton, className)}>
        <List aria-hidden />
        Menu
      </SheetTrigger>
      <SheetContent
        side="top"
        className="md:hidden"
        onCloseAutoFocus={(e) => {
          if (hashLink.onCloseAutoFocus(e)) return;
          const trigger = triggerRef.current;
          if (trigger && trigger.isConnected && trigger.getClientRects().length > 0) return;
          e.preventDefault();
          document.getElementById("main")?.focus({ preventScroll: true });
        }}
      >
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <SheetDescription className="sr-only">Site navigation</SheetDescription>
        <div className="site-container flex h-14 items-center justify-between">
          <Link href="/" onClick={close} className="font-serif type-h3 text-foreground">
            {SITE_NAME}
          </Link>
          <SheetClose className={menuButton}>
            <X aria-hidden />
            Close
          </SheetClose>
        </div>
        <nav aria-label="Primary" className="site-container pt-2 pb-4">
          <NavLinks size="lg" onNavigate={close} />
          <ResumeLink tone="quiet" onClick={close} className="flex py-3 type-small" />
        </nav>
        <StatusNote
          onNavigate={(e) => {
            hashLink.onLinkClick(e);
            close();
          }}
          className="site-container pb-4"
        />
        <div className="site-container border-t border-border py-3">
          <ThemeButton labelled className="-ml-1" />
        </div>
      </SheetContent>
    </Sheet>
  );
}
