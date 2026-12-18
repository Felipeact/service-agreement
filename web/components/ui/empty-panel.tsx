import type { ReactNode } from "react";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

type EmptyPanelProps = {
  title: string;
  text?: string;
  /** A drawing above the title for a first-use or all-clear moment; leave it off for a plain "no results". */
  art?: ReactNode;
  /** A recovery action, when there is one. */
  children?: ReactNode;
};

/** What a list shows when it has nothing to list: the approved mockup's white `.box` with its centred `.empty` text. */
export function EmptyPanel({ title, text, art, children }: EmptyPanelProps) {
  return (
    <Empty className="box empty flex-none gap-3">
      {art && <EmptyMedia className="mb-0 text-[var(--ink3)]">{art}</EmptyMedia>}
      <EmptyHeader className="max-w-none gap-1">
        <EmptyTitle className="text-[17px] font-semibold tracking-[-0.01em] text-[var(--ink)]">{title}</EmptyTitle>
        {text && <EmptyDescription className="text-[14px] text-[var(--ink2)]">{text}</EmptyDescription>}
      </EmptyHeader>
      {children}
    </Empty>
  );
}
