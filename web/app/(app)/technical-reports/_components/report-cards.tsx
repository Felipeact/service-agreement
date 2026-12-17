import Link from "next/link";
import { ClipboardCheck, FilePen, Send } from "lucide-react";
import type { ReportSummary } from "@/application/ports";
import { KIND_LABELS, STATUS_LABELS, formatReportNumber, type ReportStatus } from "@/domain/technical-reports";
import type { DayGroup } from "@/domain/technical-reports/list";

/** The tint and mark of a report's status: a draft to finish, one out with the client, or one that is done. */
const STATUS_LOOK: Record<ReportStatus, { icon: typeof FilePen; tone: string }> = {
  draft: { icon: FilePen, tone: "bg-action-tint text-action" },
  sent: { icon: Send, tone: "bg-pill-sent text-pill-sent-ink" },
  awaiting_confirmation: { icon: Send, tone: "bg-pill-sent text-pill-sent-ink" },
  signed_on_site: { icon: ClipboardCheck, tone: "bg-pill-completed text-pill-completed-ink" },
  confirmed: { icon: ClipboardCheck, tone: "bg-pill-completed text-pill-completed-ink" },
};

/** The pill's word on a card, short enough to sit beside the client's name (the full status is in the card's label). */
const SHORT_STATUS: Record<ReportStatus, string> = { draft: "Draft", sent: "Sent", awaiting_confirmation: "Awaiting", signed_on_site: "Signed", confirmed: "Confirmed" };

/**
 * The reports on a phone (SP-10): cards grouped by work day, newest first, each one tap to open. Presentational; the list view groups
 * them and the table takes over from 1024px. Opening a report slides it in from the right.
 */
export function ReportCards({ groups }: { groups: DayGroup<ReportSummary>[] }) {
  return (
    <div className="flex flex-col gap-4 lg:hidden">
      {groups.map((group) => (
        <section key={group.day} aria-label={group.label} className="flex flex-col gap-2">
          <h2 className="px-1 text-label-sm font-bold tracking-wide text-ink-2 uppercase">{group.label}</h2>
          <ul className="flex flex-col gap-2 md:grid md:grid-cols-2">
            {group.rows.map((report) => {
              const look = STATUS_LOOK[report.status];
              const Mark = look.icon;
              const number = `${formatReportNumber(report.number)}${report.version > 1 ? ` v${report.version}` : ""}`;
              return (
                <li key={report.id}>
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
                    <span className={`shrink-0 rounded-full px-2 py-1 text-label-sm leading-4 font-semibold ${look.tone}`}>{SHORT_STATUS[report.status]}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
