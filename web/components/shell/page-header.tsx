import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  /** Shown beside the title, e.g. a status pill. */
  badge?: ReactNode;
  /** One line under the title that says where things stand, e.g. "3 need follow-up · $59,890/yr open". */
  subtitle?: ReactNode;
  /** Filters and search. */
  controls?: ReactNode;
  /** The single primary action. */
  action?: ReactNode;
  /** A greeting-sized title, for the page a member lands on. */
  large?: boolean;
};

/** Title (and its one-line standing) on the left, controls and one primary action on the right; stacks on mobile. */
export function PageHeader({ title, badge, subtitle, controls, action, large = false }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end md:gap-2.5">
      <div className="flex flex-col gap-2 md:mr-auto">
        <div className="flex items-center gap-2.5">
          <h1 className={`leading-none font-medium tracking-[-0.035em] ${large ? "text-[36px] lg:text-[52px]" : "text-[32px] lg:text-[44px]"}`}>{title}</h1>
          {badge}
        </div>
        {subtitle && <p className="text-[15px] text-ink-2 lg:text-[17px]">{subtitle}</p>}
      </div>
      {(controls || action) && (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          {controls}
          {action}
        </div>
      )}
    </header>
  );
}
