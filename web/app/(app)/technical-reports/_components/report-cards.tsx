import Link from "next/link";
import { ClipboardCheck, FilePen } from "lucide-react";
import type { ReportSummary } from "@/application/ports";
import { KIND_LABELS, STATUS_LABELS, formatReportNumber, type ReportStatus } from "@/domain/technical-reports";
import type { DayGroup } from "@/domain/technical-reports/list";
import type { ShelfState } from "../_actions/shelf";
import { SwipeCard } from "./swipe-card";

/** The tint and mark of a report's status: a draft to finish, or a finished one. Reports are not signed, so older statuses read as finished. */
const DRAFT_LOOK = { icon: FilePen, tone: "bg-action-tint text-action" };
const FINISHED_LOOK = { icon: ClipboardCheck, tone: "bg-pill-completed text-pill-completed-ink" };
const lookOf = (status: ReportStatus) => (status === "draft" ? DRAFT_LOOK : FINISHED_LOOK);

/**
 * The reports on a phone (SP-10): cards grouped by work day, newest first, each one tap to open. Presentational; the list view groups
 * them and the table takes over from 1024px. Opening a report slides it in from the right; sliding a card left shows Delete, Archive
 * or Restore.
 */
type ShelfActions = { deleteDraft: (id: string) => Promise<ShelfState>; archive: (id: string) => Promise<ShelfState>; restore: (id: string) => Promise<ShelfState> };

export function ReportCards({ groups, shelf }: { groups: DayGroup<ReportSummary>[]; /** Swipe left to delete a draft or archive a finished report (SP-19). */ shelf: ShelfActions }) {
  return (
    <div className="flex flex-col gap-4 lg:hidden">
      {groups.map((group) => (
        <section key={group.day} aria-label={group.label} className="flex flex-col gap-2">
          <h2 className="px-1 text-label-sm font-bold tracking-wide text-ink-2 uppercase">{group.label}</h2>
          <ul className="flex flex-col gap-2 md:grid md:grid-cols-2">
            {group.rows.map((report) => {
              const look = lookOf(report.status);
              const Mark = look.icon;
              const number = `${formatReportNumber(report.number)}${report.version > 1 ? ` v${report.version}` : ""}`;
              return (
                <li key={report.id}>
                  <SwipeCard
                    reportId={report.id}
                    name={`${number}, ${report.clientName}`}
                    action={report.archived ? "restore" : report.status === "draft" ? "delete" : "archive"}
                    run={report.archived ? shelf.restore : report.status === "draft" ? shelf.deleteDraft : shelf.archive}
                  >
                  <Link
                    href={`/technical-reports/${report.id}`}
                    transitionTypes={["nav-forward"]}
                    aria-label={`${number}, ${report.clientName}, ${STATUS_LABELS[report.status]}`}
                    className="flex min-h-[72px] items-center gap-3 rounded-panel border border-hairline bg-surface p-3.5 shadow-card transition-transform duration-100 active:scale-[0.98] active:bg-board motion-reduce:transition-none"
                  >
                    <span aria-hidden="true" className={`grid size-11 shrink-0 place-items-center rounded-control ${look.tone}`}><Mark className="size-5" /></span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate text-[15px] font-bold text-ink">{report.clientName}</span>
                      <span className="truncate text-body-md text-ink-2">{[number, `${report.unitCount} ${report.unitCount === 1 ? "unit" : "units"}`, KIND_LABELS[report.kind]].join(" · ")}</span>
                    </span>
                    <span className={`shrink-0 rounded-full px-2 py-1 text-label-sm leading-4 font-semibold ${look.tone}`}>{STATUS_LABELS[report.status]}</span>
                  </Link>
                  </SwipeCard>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
