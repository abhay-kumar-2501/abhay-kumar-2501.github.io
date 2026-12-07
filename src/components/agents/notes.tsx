import type { ReactNode } from "react";

/**
 * The Agents case study's notes, from the old page. The second toy (the replay) is cut (plan), so its note on
 * reference prices is gone, the rest are renumbered, and mentions of the replay are taken out.
 */
export const AGENT_NOTES: readonly ReactNode[] = [
  <>
    Information asymmetry here just means that participants don’t all know the same things. The playground draws it as
    fog; that is my illustration, not the study’s design.
  </>,
  <>
    The “agents” in the playground are a few lines of arithmetic that run in your browser, not language models. They
    show the setting; they are not the research code.
  </>,
  <>A trial is one full run of the simulation under one version of the rules.</>,
  <>This page shows no results from the study. Every number on it comes from the toy model.</>,
];

export const agentNote = (n: number) => AGENT_NOTES[n - 1];
