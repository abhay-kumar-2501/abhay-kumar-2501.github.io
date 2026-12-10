"use client";

import { useSyncExternalStore, type ReactNode } from "react";

import { CALL_EVENT, callSeen } from "./call-content";

function subscribe(onChange: () => void) {
  window.addEventListener(CALL_EVENT, onChange);
  return () => window.removeEventListener(CALL_EVENT, onChange);
}

/**
 * Shows `before` until the visitor has made or skipped "Make the call" in this tab, then `after`. Home uses it on
 * the sentiment case-study row, whose usual summary prints the answer. The server (and a visit without JavaScript)
 * renders `before`; on the client it reads sessionStorage, again on each save of the call (`CALL_EVENT`).
 */
export function CallGate({ before, after }: { before: ReactNode; after: ReactNode }) {
  const seen = useSyncExternalStore(subscribe, callSeen, () => false);
  return <>{seen ? after : before}</>;
}
