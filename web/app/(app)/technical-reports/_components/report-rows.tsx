import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ReportSummary } from "@/application/ports";
import { STATUS_LABELS, formatReportNumber, type ReportKind } from "@/domain/technical-reports";
import { groupByDay } from "@/domain/technical-reports/list";

/** The short mark on a row's chip, so the kind of job reads at a glance. */
const KIND_MARK: Record<ReportKind, string> = { preventive_maintenance: "PM", diagnostic: "SVC", other: "JOB" };

/**
 * The reports on a phone or tablet (SP-21, approved mockup): grouped by work day under small capitals, each a row with the kind of
 * job, the client and site, and its state. A tap pushes the report in from the right. Desktop keeps the table.
 */
export function ReportRows({ reports, today }: { reports: ReportSummary[]; today: string }) {
  return (
    <div className="flex flex-col lg:hidden">
      {groupByDay(reports, today).map((group) => (
        <section key={group.day} aria-label={group.label} className="field-group">
          <h2 className="m-0 px-1 pt-3 pb-2 text-[13px] font-semibold tracking-[.04em] text-[#6b7280] uppercase">{group.label}</h2>
          <ul className="m-0 list-none overflow-hidden rounded-2xl bg-white p-0 ring-1 ring-ink/[.06]">
            {group.rows.map((report) => {
              const isDraft = report.status === "draft";
              return (
                <li key={report.id} className="relative [&+li]:before:absolute [&+li]:before:top-0 [&+li]:before:right-0 [&+li]:before:left-[68px] [&+li]:before:h-px [&+li]:before:bg-ink/[.08] [&+li]:before:content-['']">
                  <Link href={`/technical-reports/${report.id}`} transitionTypes={["nav-forward"]} className="flex min-h-16 items-center gap-3 px-4 py-2.5 transition-colors active:bg-[#f3f4f6]">
                    <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f3f4f6] text-[12px] font-bold text-[#4b5563]">{KIND_MARK[report.kind]}</span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-[16px] font-semibold text-ink">{report.clientName}</span>
                      <span className="truncate text-[14px] text-[#4b5563]">{[formatReportNumber(report.number), report.siteAddress].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${report.archived ? "bg-[#f3f4f6] text-[#4b5563]" : isDraft ? "bg-[#fffbeb] text-[#b45309]" : "bg-[#ecfdf5] text-[#047857]"}`}>
                      {report.archived ? "Archived" : STATUS_LABELS[report.status]}
                    </span>
                    <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-[#9ca3af]" strokeWidth={2.4} />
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
