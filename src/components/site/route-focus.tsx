"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * After a client-side route change, focus must never be left on <body> (the link that was focused usually
 * belonged to the old page). If it was lost, move it to <main> without scrolling, so the next Tab starts at the
 * top of the new content. When focus is still somewhere sensible (a header link, the Menu button), leave it.
 */
export function RouteFocus() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const active = document.activeElement;
    if (!active || active === document.body || !active.isConnected) {
      document.getElementById("main")?.focus({ preventScroll: true });
    }
  }, [pathname]);

  return null;
}
