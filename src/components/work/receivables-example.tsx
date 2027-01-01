"use client";

import { useState } from "react";

import { SliderField } from "@/components/ui/slider";

/**
 * The worked example on /work/veritas: one quarter of a fictional company against the same quarter a year earlier,
 * and VERITAS's receivables rule applied to it. The server HTML is the whole example at $160M, so it reads the same
 * with JavaScript off; the slider (hidden without script and in print) only changes what customers owe this year.
 *
 * The rule is check A1 in VERITAS's docs/METHODOLOGY.md: days to collect = owed / quarterly sales * days in the
 * quarter; a warning when they rise by at least 5 days and at least 10 percent on the same quarter a year earlier.
 * The level above needs 10 days, 20 percent and the same warning one quarter before, which one quarter cannot show;
 * only the slider's last step reaches 10 days, so only there is it mentioned. The check is skipped when receivables
 * are under 2 percent of a year's sales ($72M here), below the slider's range.
 */
const SALES = 900;
const QUARTER_DAYS = 90;
const OWED_BEFORE = 100;
const OWED = { min: 100, max: 200, step: 5, start: 160 } as const;
const WARNING = { days: 5, percent: 10 } as const;
const HIGHER = { days: 10, percent: 20 } as const;

const daysToCollect = (owed: number) => (owed * QUARTER_DAYS) / SALES;
const BEFORE = daysToCollect(OWED_BEFORE);
const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

const RULE = `at least ${WARNING.days} days and at least ${WARNING.percent}% longer than in the same quarter a year before`;

function verdict(owed: number): string {
  const now = daysToCollect(owed);
  const more = now - BEFORE;
  const percent = Math.round((more / BEFORE) * 100);
  if (more === 0) return `Collecting takes ${days(now)}, the same as last year. No warning.`;
  const rise = `Collecting takes ${days(more)} longer than last year, up ${percent}%.`;
  if (more < WARNING.days || percent < WARNING.percent) return `${rise} That is short of a VERITAS warning, which needs ${RULE}.`;
  const warning = `${rise} That meets the rule for a VERITAS warning: ${RULE}.`;
  if (more < HIGHER.days || percent < HIGHER.percent) return warning;
  return `${warning} The next level starts at ${HIGHER.days} days and ${HIGHER.percent}%, but only if the quarter before had a warning too, which one quarter can't show.`;
}

const cell = "py-2 pl-4 text-right whitespace-nowrap tabular";
const rowHead = "py-2 text-left font-normal text-muted-foreground";
const hairline = "rule-b [--rule-color:var(--border)] [--rule-width:1px]";

export function ReceivablesExample() {
  const [owed, setOwed] = useState<number>(OWED.start);
  const now = daysToCollect(owed);
  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-8 lg:grid-cols-12">
      <div className="min-w-0 max-w-measure lg:col-span-7">
        <table className="w-full type-small [--rule-fade:3rem]">
          <caption className="sr-only">Days to collect, this year against last year</caption>
          <thead>
            <tr className="rule-b [--rule-color:var(--rule-head-color)] [--rule-width:var(--rule-head-width)]">
              <td className="py-2" />
              <th scope="col" className={cell}>
                Last year
              </th>
              <th scope="col" className={cell}>
                This year
              </th>
            </tr>
          </thead>
          <tbody>
            <tr className={hairline}>
              <th scope="row" className={rowHead}>
                Quarterly sales
              </th>
              <td className={cell}>${SALES}M</td>
              <td className={cell}>${SALES}M</td>
            </tr>
            <tr className={hairline}>
              <th scope="row" className={rowHead}>
                Owed by customers at quarter end (receivables)
              </th>
              <td className={cell}>${OWED_BEFORE}M</td>
              <td className={cell}>${owed}M</td>
            </tr>
            <tr className={hairline}>
              <th scope="row" className={rowHead}>
                Days to collect
              </th>
              <td className={cell}>{BEFORE}</td>
              <td className={cell}>{now}</td>
            </tr>
          </tbody>
        </table>
        <p className="mt-4">
          Days to collect is what customers owe, divided by the quarter&apos;s sales, times its {QUARTER_DAYS} days. For this
          year that is ${owed}M divided by ${SALES}M, times {QUARTER_DAYS}, or {days(now)}.
        </p>
      </div>

      <div className="min-w-0 max-w-measure lg:col-span-4 lg:col-start-9">
        <div data-print="hide" className="mb-6 max-w-72 [html:not(.js)_&]:hidden">
          <SliderField
            label="Change what is owed this year"
            valueText={`$${owed}M`}
            aria-valuetext={`$${owed} million, ${days(now)} to collect`}
            min={OWED.min}
            max={OWED.max}
            step={OWED.step}
            value={[owed]}
            onValueChange={(v) => setOwed(v[0])}
            minLabel={`$${OWED.min}M`}
            maxLabel={`$${OWED.max}M`}
          />
        </div>
        <p aria-live="polite">{verdict(owed)}</p>
      </div>
    </div>
  );
}
