import Link from "next/link";
import { Fragment, type ReactNode } from "react";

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
  /** The trail above the title on a nested page, e.g. Customers / Northgate Properties. */
  crumbs?: ReactNode;
  /** Kept for callers; the mockup gives every page the same title size. */
  large?: boolean;
};

/**
 * The page head from the approved redesign mockup (docs/redesign-mockup, `head`): the gradient hairline on top, the title
 * and its one-line standing on the left, the actions on the right.
 */
export function PageHeader({ title, badge, subtitle, controls, action, crumbs }: PageHeaderProps) {
  return (
    <header className="phead">
      {crumbs && <div className="crumbs">{crumbs}</div>}
      <div className="row">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1>{title}</h1>
            {badge}
          </div>
          {subtitle && <p className="sub">{subtitle}</p>}
        </div>
        {(controls || action) && (
          <div className="acts">
            {controls}
            {action}
          </div>
        )}
      </div>
    </header>
  );
}

/**
 * The mockup's crumb trail (`crumbs`): each step a link and a slash, then where you are. Plain data in, so a server page can pass
 * it without building the links itself.
 */
export function Crumbs({ trail, current }: { trail: { href: string; label: string }[]; current: string }) {
  return (
    <>
      {trail.map((step) => (
        <Fragment key={step.href}>
          <Link href={step.href}>{step.label}</Link>
          <span>/</span>
        </Fragment>
      ))}
      <span>{current}</span>
    </>
  );
}
