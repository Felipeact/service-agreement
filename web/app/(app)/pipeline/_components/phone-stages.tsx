"use client";

import type { PipelineStage } from "@/lib/pipeline-stage";
import { STAGE_PILL } from "./kanban-column";

/** The stage the phone shows: one of the board's columns, or Expiring soon. */
export type PhoneStage = PipelineStage | "expiring";

/**
 * Pipeline on a phone or tablet (SP-22, approved mockup): the board's columns become a row of stage chips, each with its count, and
 * only the chosen stage's cards show under it. A computer keeps the whole board (the chips show below 1024px only, app/redesign.css).
 */
export function PhoneStages({ stages, counts, current, onPick }: { stages: PhoneStage[]; counts: Record<PhoneStage, number>; current: PhoneStage; onPick: (stage: PhoneStage) => void }) {
  return (
    <div className="phone-stages" role="group" aria-label="Stage">
      {stages.map((stage) => (
        <button key={stage} type="button" aria-pressed={stage === current} aria-controls={`panel-${stage}`} onClick={() => onPick(stage)}>
          {stage === "expiring" ? "Expiring" : STAGE_PILL[stage].label} <span>{counts[stage]}</span>
        </button>
      ))}
    </div>
  );
}

/** The stage the phone opens on: Sent when something waits on a customer, else the first stage that holds a card. */
export function firstPhoneStage(stages: PhoneStage[], counts: Record<PhoneStage, number>): PhoneStage {
  if (counts.sent > 0) return "sent";
  return stages.find((stage) => counts[stage] > 0) ?? stages[0]!;
}
