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
 * An overview stat card in the redesign (SP-38): 20px padding, a faint ring, 24px radius, the figure large and medium weight.
 * Presentational only; the page computes the figure.
 */
export function StatCard({ label, value, unit, note, indicator, className }: StatCardProps) {
  return (
    <div data-slot="stat-card" className={cn("flex flex-col gap-1.5 rounded-panel bg-surface p-5 shadow-card ring-1 ring-ink/5", className)}>
      <p className="text-body-md font-medium text-ink-2">{label}</p>
      <div className="flex items-end justify-between gap-2">
        <p className="text-[32px] leading-10 font-medium tracking-[-0.03em] text-ink lg:text-[36px]">
          {value}
          {unit && <span className="ml-1.5 text-label-sm font-medium text-ink-2">{unit}</span>}
        </p>
        {indicator}
      </div>
      {note && <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 border-t border-hairline pt-2 text-label-sm leading-[18px] text-ink-2">{note}</p>}
    </div>
  );
}
