import type { ReactNode } from "react";
import type { PipelineCard } from "@/application/ports";
import { needsFollowUp } from "@/domain/pipeline";
import { formatCad } from "@/lib/money";
import { STAGE_META, type PipelineStage } from "@/lib/pipeline-stage";
import { KanbanCard } from "./kanban-card";

/** The mockup's stage names and pill tones (In progress blue, Sent violet, Accepted amber, Signed green, Refused red). */
export const STAGE_PILL: Record<PipelineStage, { label: string; tone: string }> = {
  in_progress: { label: "In progress", tone: "blue" },
  sent: { label: "Sent", tone: "violet" },
  accepted: { label: "Accepted", tone: "warn" },
  completed: { label: "Signed", tone: "ok" },
  refused: { label: "Refused", tone: "bad" },
};

/** A column's head from the mockup: the stage pill on the left, the column's yearly total on the right. */
export function ColumnHeader({ id, title, tone, count, total }: { id: string; title: ReactNode; tone: string; count: number; total: string }) {
  return (
    <header>
      <h2 id={id} data-column-title="" className={`pill ${tone}`}>
        {title}
      </h2>
      <span>
        <span className="sr-only">
          <span data-column-count>{count}</span> {count === 1 ? "agreement" : "agreements"},{" "}
        </span>
        <span data-column-total>{total}</span>
      </span>
    </header>
  );
}

/** One stage of the board: the mockup's soft column with its cards. An empty stage says so in one quiet line. */
export function KanbanColumn({ stage, cards }: { stage: PipelineStage; cards: PipelineCard[] }) {
  const meta = STAGE_META[stage];
  const pill = STAGE_PILL[stage];
  const totalCents = cards.reduce((sum, card) => sum + (card.annualCents ?? 0), 0);
  const allUnpriced = cards.length > 0 && cards.every((card) => card.annualCents === undefined);
  const followUps = cards.filter(needsFollowUp).length;
  return (
    <section data-column={stage} id={`panel-${stage}`} aria-labelledby={`column-${stage}`} className="col">
      <ColumnHeader id={`column-${stage}`} title={pill.label} tone={pill.tone} count={cards.length} total={allUnpriced ? "Unpriced" : formatCad(totalCents)} />
      {followUps > 0 && (
        <span data-column-follow-up className="sr-only">
          {followUps} to follow up
        </span>
      )}
      {cards.length === 0 ? <p className="muted" style={{ margin: 0, padding: "8px", fontSize: "13px" }}>{meta.emptyText}</p> : cards.map((card, index) => <KanbanCard key={card.id} card={card} index={index} />)}
    </section>
  );
}
