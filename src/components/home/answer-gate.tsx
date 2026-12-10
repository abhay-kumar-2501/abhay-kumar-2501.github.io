"use client";

import { useSyncExternalStore, type ReactNode } from "react";

import { GUESS_EVENT, answerShown } from "./guess-content";

function subscribe(onChange: () => void) {
  window.addEventListener(GUESS_EVENT, onChange);
  return () => window.removeEventListener(GUESS_EVENT, onChange);
}

/**
 * Shows `before` until the visitor has made or skipped the strategy guess in this tab, then `after`. Home uses it on
 * the sentiment case-study row, whose usual summary prints the answer. The server (and a visit without JavaScript)
 * renders `before`; on the client it reads sessionStorage, again on each save of the call (`GUESS_EVENT`).
 */
export function AnswerGate({ before, after }: { before: ReactNode; after: ReactNode }) {
  const seen = useSyncExternalStore(subscribe, answerShown, () => false);
  return <>{seen ? after : before}</>;
}
