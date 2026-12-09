"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

import { FootnoteList } from "@/components/content/footnote-list";
import { FootnoteRef } from "@/components/content/footnote-ref";
import { note, SENTIMENT_NOTES } from "@/components/sentiment/notes";

/**
 * Figure numbers in page order. The explorer sits second on the page but opens on request, so the figures after
 * it are numbered 2 and 3 while it is closed and 3 and 4 once it is open (the explorer is then Fig. 2).
 */
type FigureOrderValue = { explorerOpen: boolean; setExplorerOpen: (open: boolean) => void };

const FigureOrderContext = createContext<FigureOrderValue>({ explorerOpen: false, setExplorerOpen: () => {} });

export function FigureOrder({ children }: { children: ReactNode }) {
  const [explorerOpen, setExplorerOpen] = useState(false);
  const value = useMemo(() => ({ explorerOpen, setExplorerOpen }), [explorerOpen]);
  return <FigureOrderContext.Provider value={value}>{children}</FigureOrderContext.Provider>;
}

export const useFigureOrder = () => useContext(FigureOrderContext);

/** Numbers for the figures after Fig. 1. */
export function useFigureNumbers() {
  const { explorerOpen } = useContext(FigureOrderContext);
  return { explorer: 2, coefficients: explorerOpen ? 3 : 2, coin: explorerOpen ? 4 : 3 };
}

/*
 * Note numbers in reading order, the same way. The explorer's what-if note is the last note in the list (8) while
 * the explorer is closed. Its marker sits inside the explorer, between notes 4 and 5 in the page, so once the
 * explorer is open it becomes note 5 and notes 5 to 7 become 6 to 8. `n` below is always the closed-order number,
 * the index into SENTIMENT_NOTES.
 */
const EXPLORER_NOTE = 8;
const EXPLORER_NOTE_OPEN = 5;

export function noteNumber(n: number, explorerOpen: boolean): number {
  if (!explorerOpen) return n;
  if (n === EXPLORER_NOTE) return EXPLORER_NOTE_OPEN;
  return n >= EXPLORER_NOTE_OPEN ? n + 1 : n;
}

/**
 * A note marker numbered in reading order (see noteNumber). `closedOnly` renders it only while the explorer is
 * closed: a second marker for the explorer's note, which the explorer's own marker replaces once it is open (one
 * marker per note number, so the ids stay unique).
 */
export function SentimentNoteRef({ n, closedOnly = false }: { n: number; closedOnly?: boolean }) {
  const { explorerOpen } = useContext(FigureOrderContext);
  if (closedOnly && explorerOpen) return null;
  return <FootnoteRef n={noteNumber(n, explorerOpen)} note={note(n)} />;
}

/** The notes list, in reading order (see noteNumber). */
export function SentimentNoteList({ className }: { className?: string }) {
  const { explorerOpen } = useContext(FigureOrderContext);
  const items = SENTIMENT_NOTES.map((body, i) => ({ n: noteNumber(i + 1, explorerOpen), note: body })).sort(
    (a, b) => a.n - b.n,
  );
  return <FootnoteList className={className} notes={items} />;
}
