"use client";

import { motion } from "motion/react";
import { SampleLabel } from "@/components/site/mock-ui";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

type YearLine = { name: string; count: number; months: readonly number[]; perVisit: number };

/** Invented sample: one building's service year. Each line is units times visits times the cost of a visit. */
const LINES: readonly YearLine[] = [
  { name: "Rooftop units", count: 3, months: [2, 5, 8, 11], perVisit: 480 },
  { name: "Exhaust fans", count: 2, months: [3, 9], perVisit: 240 },
  { name: "Boiler", count: 1, months: [9], perVisit: 1140 },
  { name: "Backflow preventers", count: 2, months: [4], perVisit: 180 },
  { name: "Emergency lighting", count: 1, months: [0, 6], perVisit: 260 },
];

const yearly = (line: YearLine) => line.count * line.months.length * line.perVisit;
const money = (dollars: number) => `$${dollars.toLocaleString("en-CA")}`;
const TOTAL = LINES.reduce((sum, line) => sum + yearly(line), 0);

/** A visit cell fills in month by month, once, as the page opens: the page's one orchestrated motion. */
const CELL = {
  hidden: { opacity: 0.12, scaleY: 0.35 },
  show: (month: number) => ({ opacity: 1, scaleY: 1, transition: { delay: 0.35 + month * 0.09, duration: 0.45, ease: [0.22, 1, 0.36, 1] as const } }),
};

/**
 * Concept C's hero: the whole service year of one invented building, each line lighting its visit months and carrying
 * its yearly price, with the year's total at the foot. The data is in the markup; the motion only reveals it.
 */
export function YearGrid() {
  return (
    <figure className="flex flex-col gap-3">
      <motion.div initial="hidden" animate="show" className="flex flex-col rounded-panel border border-hairline bg-surface p-4 shadow-float sm:p-6">
        <div className="hidden grid-cols-[11rem_minmax(0,1fr)_6rem] gap-4 pb-3 sm:grid">
          <span className="text-[12px] font-semibold text-ink-2">Harbour Point Tower</span>
          <div className="grid grid-cols-12 gap-1">
            {MONTHS.map((month) => (
              <span key={month} className="text-center text-[11px] font-semibold text-ink-2">
                {month}
              </span>
            ))}
          </div>
          <span className="text-right text-[12px] font-semibold text-ink-2">A year</span>
        </div>
        <ul className="flex flex-col divide-y divide-hairline border-t border-hairline">
          {LINES.map((line) => (
            <li key={line.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3 sm:grid-cols-[11rem_minmax(0,1fr)_6rem]">
              <span className="text-[14px] font-medium">
                {line.name} <span className="text-ink-2">x{line.count}</span>
              </span>
              <div className="col-span-2 row-start-2 grid grid-cols-12 gap-1 sm:col-span-1 sm:row-start-auto">
                {MONTHS.map((month, i) =>
                  line.months.includes(i) ? (
                    <motion.span key={month} custom={i} variants={CELL} className="h-7 origin-bottom rounded-[4px] bg-action sm:h-9">
                      <span className="sr-only">Visit in {month}</span>
                    </motion.span>
                  ) : (
                    <span key={month} className="h-7 rounded-[4px] bg-board sm:h-9" />
                  ),
                )}
              </div>
              <span className="text-right text-[14px] font-semibold">{money(yearly(line))}</span>
            </li>
          ))}
        </ul>
        <div className="flex items-baseline justify-between gap-4 border-t border-ink pt-4">
          <span className="text-[14px] text-ink-2">One agreement, signed once</span>
          <span className="text-[26px] font-bold tracking-[-0.03em] sm:text-[32px]">{money(TOTAL)}</span>
        </div>
      </motion.div>
      <figcaption className="flex items-center gap-2 text-[12px] text-ink-2">
        <SampleLabel /> An invented building&apos;s service year.
      </figcaption>
    </figure>
  );
}
