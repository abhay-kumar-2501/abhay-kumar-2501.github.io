"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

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
