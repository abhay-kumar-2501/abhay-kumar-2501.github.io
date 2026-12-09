import type { ReactNode } from "react";

/** The Agents case study&apos;s notes, from the old page. The toy market is cut, so the notes that only explained it are gone. */
export const AGENT_NOTES: readonly ReactNode[] = [
  <>Information asymmetry here just means that participants don&apos;t all know the same things.</>,
  <>A trial is one full run of the simulation under one version of the rules.</>,
];

export const agentNote = (n: number) => AGENT_NOTES[n - 1];
