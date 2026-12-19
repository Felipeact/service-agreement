"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import type { ImportHistoryRow, PipelineCard } from "@/application/ports";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { EmptyPanel } from "@/components/ui/empty-panel";
import { RooftopScene, Spot } from "@/components/ui/illustrations";
import { FOLLOW_UP_AFTER_DAYS, needsFollowUp, sortForColumn, type ExpiringAgreement } from "@/domain/pipeline";
import { PIPELINE_STAGES, type PipelineStage } from "@/lib/pipeline-stage";
import { formatCad } from "@/lib/money";
import { useItemWords } from "@/components/shell/item-words";
import { itemText } from "@/domain/org-settings";
import { ExpiringColumn } from "./expiring-column";
import { LiveRefresh } from "./live-refresh";
import { KanbanColumn } from "./kanban-column";
import { pipelineStats } from "@/lib/pipeline-stats";
import { PipelineSummary } from "./pipeline-summary";
import { RecentImports } from "./recent-imports";
import { firstPhoneStage, PhoneStages, type PhoneStage } from "./phone-stages";

/** The age filter's choices: an agreement that has sat this many days in its stage or longer. */
const AGE_CHOICES = [
  { value: 0, label: "Any age" },
  { value: 7, label: "7+ days" },
  { value: 14, label: "14+ days" },
  { value: 30, label: "30+ days" },
];

/** What "needs follow-up" means, read from the thresholds the board uses so the two cannot drift apart. */
const FOLLOW_UP_RULE = `Follow up after ${FOLLOW_UP_AFTER_DAYS.in_progress} days in progress, ${FOLLOW_UP_AFTER_DAYS.sent} sent or accepted.`;

/** True while a key press belongs to a field, a dialog or a shortcut chord, not to the board. */
function typingElsewhere(event: globalThis.KeyboardEvent): boolean {
  if (event.metaKey || event.ctrlKey || event.altKey) return true;
  const target = event.target;
  if (target instanceof Element && target.closest("input, textarea, select, [contenteditable=true], dialog[open]")) return true;
  return Boolean(document.querySelector("dialog[open]"));
}

type PipelineViewProps = {
  cards: PipelineCard[];
  /** The page's title: a greeting for the member who just landed ("Good morning, Jamie"). */
  title?: string;
  canCreate?: boolean;
  /** Replaces the plain New agreement link, e.g. with the dialog that starts one (the page supplies it for writers). */
  newAgreement?: ReactNode;
  /** Accepted agreements ending soon: the sixth column, beside Refused. */
  expiring?: ExpiringAgreement[];
  /** The business day `expiring` was read for. */
  today?: string;
  /** The newest equipment imports, shown under the board. */
  imports?: ImportHistoryRow[];
  /** Open with the board narrowed to the agreements that need follow-up (the bell's link, `?followups=1`). */
  initialFollowUpOnly?: boolean;
};

/**
 * The Pipeline page from the approved redesign mockup (docs/redesign-mockup, page "a-pipeline"): the head with how many need
 * follow-up and what is open, Import a list and New agreement; four tiles; the filter row; the board of stage columns (the
 * sixth, Expiring soon, beside Refused); and the latest imports under it. The board scrolls sideways on a phone.
 */
export function PipelineView({ cards, title = "Pipeline", canCreate = false, newAgreement, expiring = [], today = "", imports = [], initialFollowUpOnly = false }: PipelineViewProps) {
  const words = useItemWords();
  const [followUpOnly, setFollowUpOnly] = useState(initialFollowUpOnly);
  const [minAge, setMinAge] = useState(0);
  const [query, setQuery] = useState("");

  const stats = pipelineStats(cards, today);
  const needle = query.trim().toLowerCase();
  const shown = cards.filter((card) => (!followUpOnly || needsFollowUp(card)) && card.ageDays >= minAge && (!needle || `${card.site} ${card.customer}`.toLowerCase().includes(needle)));
  const filtered = followUpOnly || minAge > 0 || needle !== "";
  const byStage = (stage: PipelineStage) => sortForColumn(stage, shown.filter((card) => card.stage === stage));
  const empty = cards.length === 0 && expiring.length === 0;
  const subtitle = empty ? undefined : `${stats.followUpCount} need follow-up · ${formatCad(stats.openCents)}/yr open`;
  const phoneStages: PhoneStage[] = [...PIPELINE_STAGES, "expiring"];
  const stageCounts = Object.fromEntries(phoneStages.map((stage) => [stage, stage === "expiring" ? expiring.length : byStage(stage).length])) as Record<PhoneStage, number>;
  const [pickedStage, setPickedStage] = useState<PhoneStage | null>(null);
  const phoneStage = pickedStage ?? firstPhoneStage(phoneStages, stageCounts);

  // j and k step through the cards on screen, Enter (a card is a link) opens the one in focus.
  useEffect(() => {
    function handleKey(event: globalThis.KeyboardEvent) {
      if ((event.key !== "j" && event.key !== "k") || typingElsewhere(event)) return;
      const cardsOnScreen = [...document.querySelectorAll<HTMLElement>("[data-board] [data-card], [data-board] [data-expiring]")].filter((node) => node.offsetParent !== null);
      if (cardsOnScreen.length === 0) return;
      event.preventDefault();
      const at = cardsOnScreen.findIndex((node) => node === document.activeElement);
      const next = event.key === "j" ? Math.min(at + 1, cardsOnScreen.length - 1) : Math.max(at === -1 ? 0 : at - 1, 0);
      cardsOnScreen[next].focus();
      cardsOnScreen[next].scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, []);

  return (
    <>
      <PageHeader
        title={title}
        subtitle={subtitle}
        action={
          <>
            <Link className="btn white sm" href="/imports">
              Import a list
            </Link>
            {canCreate ? newAgreement : undefined}
          </>
        }
      />

      {empty ? (
        <EmptyPanel title="No agreements yet" text={itemText("Add the customer and site, import the equipment list, review the rows, then send a priced agreement. It appears here by stage, with its age.", words)} art={<RooftopScene className="w-56 text-ink-2" />} />
      ) : (
        <>
          <PipelineSummary stats={stats} expiring={expiring} />

          <section aria-labelledby="board-title" style={{ display: "grid", gap: "16px" }}>
            <h2 id="board-title" className="sr-only">
              Deal pipeline
            </h2>
            <div className="filters">
              <div className="seg" role="group" aria-label="Filter">
                <button type="button" aria-pressed={!followUpOnly} onClick={() => setFollowUpOnly(false)}>
                  All
                </button>
                <button type="button" data-summary="follow-ups" aria-pressed={followUpOnly} onClick={() => setFollowUpOnly(true)} title={FOLLOW_UP_RULE}>
                  Needs follow-up ({stats.followUpCount})
                </button>
              </div>
              <label>
                <span className="sr-only">Search deal name or company</span>
                <input className="in" type="search" placeholder="Search deal or company" value={query} onChange={(event) => setQuery(event.target.value)} style={{ minHeight: "40px", width: "220px", maxWidth: "100%" }} />
              </label>
              <label>
                <span className="sr-only">Time in stage</span>
                <select id="board-age" className="in" value={minAge} onChange={(event) => setMinAge(Number(event.target.value))} style={{ minHeight: "40px", width: "auto" }}>
                  {AGE_CHOICES.map((choice) => (
                    <option key={choice.value} value={choice.value}>
                      {choice.label}
                    </option>
                  ))}
                </select>
              </label>
              <Link className="btn white sm" href="/agreements" style={{ marginLeft: "auto" }}>
                List view
              </Link>
              <p className="sr-only">Press j and k to move between cards.</p>
              <div className="sr-only">
                <LiveRefresh />
              </div>
            </div>

            {filtered && shown.length === 0 ? (
              <EmptyPanel
                title={followUpOnly ? "Nothing needs follow-up" : "No agreements this old"}
                text={followUpOnly ? "Every open agreement is within its follow-up time." : "Every agreement changed more recently than that."}
                art={<Spot kind="signature" />}
              >
                <Button
                  onClick={() => {
                    setFollowUpOnly(false);
                    setMinAge(0);
                  }}
                >
                  Show all agreements
                </Button>
              </EmptyPanel>
            ) : (
              <>
              <PhoneStages stages={phoneStages} counts={stageCounts} current={phoneStage} onPick={setPickedStage} />
              <div data-board data-phone-stage={phoneStage} className="board" style={{ gridTemplateColumns: "repeat(6, minmax(220px, 1fr))" }}>
                {PIPELINE_STAGES.map((stage) => (
                  <KanbanColumn key={stage} stage={stage} cards={byStage(stage)} />
                ))}
                <ExpiringColumn rows={expiring} today={today} />
              </div>
              </>
            )}
          </section>
        </>
      )}

      <RecentImports jobs={imports} />
    </>
  );
}
