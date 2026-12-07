"use client";

import { useState } from "react";
import Link from "next/link";
import { List, X } from "@phosphor-icons/react";

import { NavLinks } from "@/components/site/nav-links";
import { ThemeButton } from "@/components/site/theme";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { RESUME_LABEL, RESUME_PATH, SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";

const menuButton =
  "-mr-2 inline-flex h-10 items-center gap-2 rounded-sm px-2 type-small text-foreground transition-colors duration-120 ease-out hover:bg-accent [&_svg]:size-5";

/**
 * Below 768px: a "Menu" button that opens a sheet from the top. The sheet repeats the header row (wordmark left,
 * "Close" where "Menu" was), then the nav at h3 size, then résumé and theme on the last row. Radix traps focus,
 * closes on Esc, and returns focus to the Menu button.
 */
export function MobileMenu({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger className={cn(menuButton, className)}>
        <List aria-hidden />
        Menu
      </SheetTrigger>
      <SheetContent side="top" className="md:hidden">
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <SheetDescription className="sr-only">Site navigation</SheetDescription>
        <div className="site-container flex h-14 items-center justify-between">
          <Link href="/" onClick={close} className="type-small font-semibold text-foreground">
            {SITE_NAME}
          </Link>
          <SheetClose className={menuButton}>
            <X aria-hidden />
            Close
          </SheetClose>
        </div>
        <nav aria-label="Primary" className="site-container pt-2 pb-4">
          <NavLinks size="lg" onNavigate={close} />
        </nav>
        <div className="site-container flex items-center justify-between border-t border-border py-3">
          <a href={RESUME_PATH} className="nav-link type-small">
            {RESUME_LABEL}
          </a>
          <ThemeButton className="-mr-2" />
        </div>
      </SheetContent>
    </Sheet>
  );
}
