import type { ReactNode } from "react";
import { CheckIcon, CircleIcon } from "lucide-react";

const panel = "box";

/**
 * A section of the agreement page. On a draft it carries the tick its item has in "Before you send" (`isDone`), and an open
 * one is ringed amber; on a version that cannot change, `isDone` is left out and the section is plain.
 */
export function GuidedSection({
  id,
  label,
  title,
  state,
  isDone,
  action,
  children,
}: {
  id: string;
  /** The section's accessible name; defaults to the title. */
  label?: string;
  title: string;
  /** A short line beside the title: what the section holds, or what is missing. */
  state?: string;
  isDone?: boolean;
  /** A control on the right of the header, such as "Add a line". */
  action?: ReactNode;
  children: ReactNode;
}) {
  const isOpen = isDone === false;
  return (
    <section id={id} aria-label={label ?? title} className={`scroll-mt-20 overflow-hidden ${panel} ${isOpen ? "!shadow-[0_0_0_2px_var(--warn)]" : ""}`}>
      <header className="!justify-start">
        {isDone !== undefined && (
          <span className={`flex size-6 shrink-0 items-center justify-center rounded-full ${isDone ? "bg-emerald-50" : "bg-amber-50"}`}>
            {isDone ? <CheckIcon className="size-4 text-emerald-600" aria-label="Done" /> : <CircleIcon className="size-4 text-amber-500" aria-label="To do" />}
          </span>
        )}
        <div>
          <h2>{title}</h2>
          {state && <p className={isOpen ? "!font-semibold !text-[var(--warn)]" : undefined}>{state}</p>}
        </div>
        {action && <div className="ml-auto">{action}</div>}
      </header>
      {children}
    </section>
  );
}

export type Fact = { label: string; value: string; note: string; isOpen?: boolean };

/** The strip under the header: what the agreement is worth, how often, what it covers, and the term. */
export function FactsStrip({ facts }: { facts: Fact[] }) {
  return (
    <dl aria-label="At a glance" className="tiles m-0">
      {facts.map((fact) => (
        <div key={fact.label} className="tile">
          <dt className="text-[13px] text-[var(--ink3)]">{fact.label}</dt>
          <dd className={`m-0 text-[34px] leading-[1.1] font-medium tabular-nums tracking-[-0.03em] ${fact.isOpen ? "text-[var(--warn)]" : ""}`}>{fact.value}</dd>
          <dd className={`m-0 text-[13px] ${fact.isOpen ? "font-semibold text-[var(--warn)]" : "text-[var(--ink2)]"}`}>{fact.note}</dd>
        </div>
      ))}
    </dl>
  );
}
