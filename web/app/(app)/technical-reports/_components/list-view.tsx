import Link from "next/link";
import type { ReportSummary } from "@/application/ports";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyPanel } from "@/components/ui/empty-panel";
import { LinkButton } from "@/components/ui/link-button";
import { SectionPanel } from "@/components/ui/section-panel";
import { StatusPill } from "@/components/ui/status-pill";
import { KIND_LABELS, STATUS_LABELS, formatReportNumber } from "@/domain/technical-reports";

const date = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "UTC" });

/** The module is not on for this company: no data, a plain way to ask for it. */
export function ModuleOff() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Technical reports" />
      <EmptyPanel title="Technical reports are not switched on" text="This module is added by our team. Ask your account owner to contact sales to turn it on." />
    </div>
  );
}

/** The reports the member may read, newest work first. Rows are links, so nothing depends on hover. */
export function ReportListView({ reports, canCreate, canManage = false }: { reports: ReportSummary[]; canCreate: boolean; canManage?: boolean }) {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Technical reports"
        subtitle={`${reports.length} ${reports.length === 1 ? "report" : "reports"}`}
        action={
          canCreate || canManage ? (
            <div className="flex flex-col gap-2 sm:flex-row">
              {canManage && <LinkButton href="/technical-reports/webhook">Webhook</LinkButton>}
              {canManage && <LinkButton href="/technical-reports/retention">Data retention</LinkButton>}
              {canCreate && <LinkButton href="/technical-reports/assistant">Talk to the assistant</LinkButton>}
              {canCreate && <LinkButton href="/technical-reports/new" variant="primary">New report</LinkButton>}
            </div>
          ) : undefined
        }
      />
      {reports.length === 0 ? (
        <EmptyPanel title="No reports yet" text="Write the first report after your next job.">
          {canCreate && <LinkButton href="/technical-reports/new" variant="primary">New report</LinkButton>}
        </EmptyPanel>
      ) : (
        <SectionPanel id="reports-list" title="All reports" flush>
          <ul className="divide-y divide-hairline">
            {reports.map((report) => (
              <li key={report.id}>
                <Link href={`/technical-reports/${report.id}`} className="flex min-h-14 flex-col gap-1 px-4 py-3 hover:bg-ground sm:flex-row sm:items-center sm:gap-4 sm:px-5">
                  <span className="font-display text-[13px] font-bold text-ink-2">{formatReportNumber(report.number)}{report.version > 1 ? ` v${report.version}` : ""}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold">{report.clientName}</span>
                    <span className="block truncate text-[12px] text-ink-2">{[KIND_LABELS[report.kind], report.siteAddress, date.format(new Date(report.workDate))].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="text-[12px] text-ink-2">{report.unitCount} {report.unitCount === 1 ? "unit" : "units"} · {report.authorName}</span>
                  <StatusPill label={STATUS_LABELS[report.status]} tone={report.status === "draft" ? "attention" : "neutral"} />
                </Link>
              </li>
            ))}
          </ul>
        </SectionPanel>
      )}
    </div>
  );
}
