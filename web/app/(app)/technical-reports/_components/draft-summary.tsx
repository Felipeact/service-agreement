import Link from "next/link";
import { FileText } from "lucide-react";
import type { ReportPhoto, ReportRecord } from "@/application/ports";
import { KIND_LABELS, checklistProgress, formatReportNumber } from "@/domain/technical-reports";

const workDay = new Intl.DateTimeFormat("en-CA", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/**
 * A draft on a phone, as in the approved mockups (SP-10, SP-21): what it holds at a glance, with Edit and Finish report pinned at the bottom.
 * The editor and the send panel each open on their own screen (`?view=edit`, `?view=send`). Presentational; desktop keeps the editor.
 */
export function DraftSummary({ report, photos }: { report: ReportRecord; photos: ReportPhoto[] }) {
  const items = report.units.flatMap((unit) => unit.items);
  const progress = checklistProgress(items);
  const units = report.units.map((unit) => unit.tag || unit.type).filter(Boolean).join(", ");
  const rows = [
    { label: "Units", value: units || "None yet" },
    { label: "Checklist", value: progress.total === 0 ? "No checks yet" : `${progress.answered} of ${progress.total} done` },
    { label: "Photos", value: String(photos.length) },
  ];
  const needsWork = report.units.flatMap((unit) => unit.items.filter((item) => item.result === "needs_work").map((item) => ({ unit: unit.tag || unit.type, description: item.description, note: (item.note ?? "").trim() })));
  const meta = [report.siteAddress, workDay.format(new Date(`${report.workDate}T00:00:00Z`)), KIND_LABELS[report.kind]].filter(Boolean).join(" · ");
  return (
    <div className="flex flex-col gap-3.5 pb-24">
      <section aria-label="Report" className="flex flex-col gap-1 px-1 pt-1">
        <span className="flex items-center gap-2">
          <span className="rounded-full bg-[#fffbeb] px-2.5 py-0.5 text-[12px] font-semibold text-[#b45309]">Draft</span>
          <span className="text-[13px] font-semibold text-ink-2">{formatReportNumber(report.number)}</span>
        </span>
        <h1 className="mt-1.5 text-[28px] leading-[1.15] font-semibold tracking-[-0.03em]">{report.clientName}</h1>
        <p className="text-[15px] text-ink-2">{meta}</p>
      </section>
      <dl className="overflow-hidden box field-group">
        {rows.map((row) => (
          <div key={row.label} className="flex min-h-12 items-center justify-between gap-3 px-4 text-[15px] relative [&+div]:before:absolute [&+div]:before:top-0 [&+div]:before:right-0 [&+div]:before:left-4 [&+div]:before:h-px [&+div]:before:bg-ink/[.08] [&+div]:before:content-['']">
            <dt className="text-ink-2">{row.label}</dt>
            <dd className="text-right font-semibold">{row.value}</dd>
          </div>
        ))}
      </dl>
      <a href={`/technical-reports/${report.id}/preview`} target="_blank" rel="noopener" className="inline-flex h-12 items-center justify-center gap-2 rounded-[14px] border border-hairline bg-surface text-[15px] font-semibold text-ink active:bg-board">
        <FileText className="size-[18px]" aria-hidden="true" />
        Preview PDF
      </a>
      {(report.summary || report.description) && (
        <section className="box p-4 text-[15px] leading-normal">
          <h2 className="mb-1 font-bold">What you found and did</h2>
          {report.summary && <p>{report.summary}</p>}
          {report.description && <p className="mt-1 whitespace-pre-wrap text-ink-2">{report.description}</p>}
        </section>
      )}
      {needsWork.length > 0 && (
        <section aria-label="Needs work" className="rounded-panel border border-pill-sent-border bg-pill-sent/40 p-4 text-[15px] leading-normal">
          <h2 className="mb-1.5 font-bold">Needs work</h2>
          <ul className="flex flex-col gap-1.5">
            {needsWork.map((entry, index) => (
              <li key={index}>
                <span className="font-semibold">{entry.unit}: {entry.description}</span>
                <span className={`block ${entry.note ? "text-ink-2" : "font-medium text-danger"}`}>{entry.note || "Say what work is needed before sending."}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {report.recommendedWork.length > 0 && (
        <section aria-label="Recommended work" className="box p-4 text-[15px] leading-normal">
          <h2 className="mb-1 font-bold">Recommended work</h2>
          <ul className="list-disc pl-5 text-ink-2">{report.recommendedWork.map((line, index) => <li key={index}>{line}</li>)}</ul>
        </section>
      )}
      <div className="field-action-bar fixed inset-x-0 bottom-0 z-20 grid grid-cols-[1fr_2fr] gap-2.5 bg-[#f9fafb]/90 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-1px_0_rgba(3,7,18,.08)] backdrop-blur-xl">
        <Link href={`/technical-reports/${report.id}?view=edit`} transitionTypes={["nav-forward"]} className="inline-flex h-[52px] items-center justify-center rounded-full bg-surface text-[16px] font-semibold text-ink ring-1 ring-ink/[.12] transition-transform active:scale-[0.97] motion-reduce:transition-none">Edit</Link>
        <Link href={`/technical-reports/${report.id}?view=send`} transitionTypes={["nav-forward"]} className="inline-flex h-[52px] items-center justify-center rounded-full bg-ink text-[16px] font-semibold text-surface transition-transform active:scale-[0.97] motion-reduce:transition-none">Finish report</Link>
      </div>
    </div>
  );
}
