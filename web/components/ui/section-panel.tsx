import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type SectionPanelProps = {
  /** The heading's id, so the section can be named by it. */
  id: string;
  title: string;
  /** One quiet line under the title. */
  note?: ReactNode;
  /** A control at the right of the header: a button, a count. */
  action?: ReactNode;
  children: ReactNode;
  /** The body takes no padding of its own: a table or a list that runs edge to edge. */
  flush?: boolean;
  className?: string;
};

/**
 * A framed section in the approved redesign mockup's `.box` (docs/redesign-mockup, `box`): a header with the title (and a
 * note under it) at the left and an action at the right, a hairline, then the body.
 */
export function SectionPanel({ id, title, note, action, children, flush = false, className }: SectionPanelProps) {
  return (
    <section aria-labelledby={id} className={cn("box", className)}>
      <header>
        <div>
          <h2 id={id}>{title}</h2>
          {note && <p>{note}</p>}
        </div>
        {action}
      </header>
      <div className={flush ? "" : "in-box"}>{children}</div>
    </section>
  );
}
