import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type StatCardProps = {
  /** What is measured, e.g. "Pipeline value". */
  label: string;
  /** The figure itself, already formatted (money, count). Rendered in tabular numerals. */
  value: ReactNode;
  /** A small unit set beside the figure, e.g. "CAD" or "total". */
  unit?: string;
  /** One line under the figure, e.g. "2 deals in motion". Pass two spans to put one fact at each end of the line. */
  note?: ReactNode;
  /** A status pill or interval delta aligned to the figure's right edge. */
  indicator?: ReactNode;
  /** Kept so callers compile; the design has no icon on a figure card. */
  icon?: ReactNode;
  className?: string;
};

/**
 * A figure tile from the approved redesign mockup (`.tile`): the label small, the figure large and medium weight, one line
 * under it. Presentational only; the page computes the figure.
 */
export function StatCard({ label, value, unit, note, indicator, className }: StatCardProps) {
  return (
    <div data-slot="stat-card" className={cn("tile", className)}>
      <small>{label}</small>
      <div className="flex items-end justify-between gap-2">
        <b>
          {value}
          {unit && <span className="ml-1.5 text-[13px] font-medium text-[var(--ink3)]">{unit}</span>}
        </b>
        {indicator}
      </div>
      {note && <span className="d flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5">{note}</span>}
    </div>
  );
}
