/**
 * The tool registry: one source for each tool's name and site URL. Pages link to `open` with a plain external
 * link ("Open site"); per-page copy lives with the page (Home: home/content.ts, Work: work/content.ts).
 */

export type ToolId = "meridian" | "veritas" | "tie-out" | "lookthrough" | "riverbank" | "flight-deck";

export type Tool = {
  id: ToolId;
  name: string;
  /** The tool's own site ("Open site"). */
  open: string;
};

/** Every tool, in display order. */
export const TOOLS: readonly Tool[] = [
  { id: "meridian", name: "MERIDIAN", open: "https://abhay-kumar.com/meridian-site/" },
  { id: "veritas", name: "VERITAS", open: "https://veritas-sec.streamlit.app/" },
  { id: "tie-out", name: "Tie-Out", open: "https://tie-out.streamlit.app/" },
  { id: "lookthrough", name: "Lookthrough", open: "https://abhay-kumar.com/lookthrough/" },
  { id: "riverbank", name: "Riverbank", open: "https://riverbank-ashen.vercel.app/" },
  { id: "flight-deck", name: "Flight Deck", open: "https://abhay-kumar.com/flight-deck/" },
];

export function toolById(id: string): Tool | undefined {
  return TOOLS.find((t) => t.id === id);
}
