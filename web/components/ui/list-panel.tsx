import Link from "next/link";
import { initialsOf } from "@/lib/initials";
import type { ReactNode } from "react";

/**
 * The panel every list page puts its rows in, in the approved mockup's `.box`: the mockup table's mono column header
 * from 768px up (decoration for sighted scanning, hidden from assistive tech because every row names its own cells),
 * and hairline-divided rows.
 */
export function ListPanel({ columns, headings, children, footer, joined = false }: { columns: string; headings: ReactNode[]; children: ReactNode; /** A line under the rows, e.g. "Showing 6 of 6 agreements". */ footer?: ReactNode; /** The panel sits right under a toolbar that is its top: no top corners or top edge of its own. */ joined?: boolean }) {
  return (
    <div className={`box list-box overflow-hidden ${joined ? "rounded-t-none" : ""}`}>
      <div aria-hidden="true" className={`list-head hidden items-center md:grid md:gap-x-4 ${columns}`}>
        {headings.map((heading, index) => (
          <span key={index}>{heading}</span>
        ))}
      </div>
      <ul className="stagger divide-y divide-[var(--line)]">{children}</ul>
      {footer && <div className="border-t border-[var(--line)] px-5 py-3 text-[13px] text-[var(--ink3)]">{footer}</div>}
    </div>
  );
}

/** Row hover and focus treatment shared by the list pages; a row is a link or holds links. */
export const ROW_CLASSES = "transition-colors duration-150 hover:bg-[var(--soft)]";

/** A rounded tile with a name's initials in the display face; the same Action Tint for everyone, so colour never implies rank. */
export function Initials({ name, large = false }: { name: string; large?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-control bg-action-tint font-display font-semibold text-action ${large ? "size-11 text-[15px]" : "size-9 text-body-md"}`}
    >
      {initialsOf(name)}
    </span>
  );
}

export type Chip = { label: string; href: string; active: boolean; /** A stage dot class, for chips that name a pipeline stage. */ dotClass?: string };

/**
 * The mockup's segmented filter (`.seg`) as links: the active one is the white pill, the rest are one tap from it. A plain link per
 * chip keeps the page server-rendered and the filter in the URL.
 */
export function FilterChips({ label, chips }: { label: string; chips: Chip[] }) {
  return (
    <nav aria-label={label} className="seg seg-links max-w-full overflow-x-auto [scrollbar-width:none]">
      {chips.map((chip) => (
        <Link key={chip.label} href={chip.href} aria-current={chip.active ? "true" : undefined}>
          {chip.label}
        </Link>
      ))}
    </nav>
  );
}
