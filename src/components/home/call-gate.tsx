"use client";

import { useEffect, useState, type ReactNode } from "react";

import { CALL_EVENT, callSeen } from "./call-content";

/**
 * Shows `before` until the visitor has made or skipped "Make the call" in this tab, then `after`. Home uses it on
 * the sentiment case-study row, whose usual summary prints the answer. The server (and a visit without JavaScript)
 * renders `before`; the swap is read from sessionStorage on mount and on each save of the call (`CALL_EVENT`).
 */
export function CallGate({ before, after }: { before: ReactNode; after: ReactNode }) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const read = () => setSeen(callSeen());
    read();
    window.addEventListener(CALL_EVENT, read);
    return () => window.removeEventListener(CALL_EVENT, read);
  }, []);
  return <>{seen ? after : before}</>;
}
