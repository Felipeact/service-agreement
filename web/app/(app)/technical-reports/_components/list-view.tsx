import Link from "next/link";
import type { ReportSummary } from "@/application/ports";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyPanel } from "@/components/ui/empty-panel";
import { LinkButton } from "@/components/ui/link-button";
import { StatusPill } from "@/components/ui/status-pill";
import { KIND_LABELS, STATUS_LABELS, formatReportNumber } from "@/domain/technical-reports";
import { REPORT_TABS, TAB_LABELS, authorsOf, filterReports, tabCounts, type ReportFilter } from "@/domain/technical-reports/list";
import { ReportFilters, type ActiveFilter } from "./report-filters";
import { InstallAppBanner } from "@/components/shell/install-app";

const date = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "UTC" });

/** The module is not on for this company: no data, a plain way to ask for it. */
export function ModuleOff() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Field Reports" />
      <EmptyPanel title="Field Reports is not switched on" text="This module is added by our team. Ask your account owner to contact sales to turn it on." />
    </div>
  );
}

/** The address of the list with one part of the filter changed, keeping the rest. */
function listHref(filter: ReportFilter, change: Partial<ReportFilter>): string {
  const next = { ...filter, ...change };
  const query = new URLSearchParams();
  if (next.tab !== "all") query.set("status", next.tab);
  if (next.q) query.set("q", next.q);
  if (next.kind) query.set("kind", next.kind);
  if (next.author) query.set("author", next.author);
  const text = query.toString();
  return text ? `/technical-reports?${text}` : "/technical-reports";
}

/** The filters that are on besides the tab, each with the address of the list without it. */
function activeFilters(filter: ReportFilter): ActiveFilter[] {
  return [
    ...(filter.q ? [{ label: `"${filter.q}"`, removeHref: listHref(filter, { q: "" }) }] : []),
    ...(filter.kind ? [{ label: KIND_LABELS[filter.kind], removeHref: listHref(filter, { kind: null }) }] : []),
    ...(filter.author ? [{ label: filter.author, removeHref: listHref(filter, { author: null }) }] : []),
  ];
}

const CELL = "px-4 py-2 max-md:flex max-md:items-baseline max-md:justify-between max-md:gap-3 max-md:py-1 md:py-3";
const LABEL = "text-[12px] text-ink-2 md:hidden";

/**
 * The reports the member may read: status tabs with counts, a search, type and technician filters, and a table that becomes stacked
 * cards on a phone. Technicians see only their own reports, so they get no technician filter. Rows are links, nothing depends on hover.
 */
export function ReportListView({ reports, filter, canCreate, canManage = false }: { reports: ReportSummary[]; filter: ReportFilter; canCreate: boolean; canManage?: boolean }) {
  const counts = tabCounts(reports);
  const shown = filterReports(reports, filter);
  const authors = authorsOf(reports);
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Field Reports"
        subtitle="What was done on site, ready to send."
        action={canCreate ? <LinkButton href="/technical-reports/new" variant="primary" className="sm:hidden">New report</LinkButton> : undefined}
      />
      <>
          {canCreate && <InstallAppBanner />}
          <nav aria-label="Report status" className="-mb-px flex gap-1 overflow-x-auto border-b border-hairline">
            {REPORT_TABS.map((tab) => (
              <Link key={tab} href={listHref(filter, { tab })} aria-current={filter.tab === tab ? "page" : undefined} className={`inline-flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-[13px] font-semibold ${filter.tab === tab ? "border-action text-action" : "border-transparent text-ink-nav hover:text-ink"}`}>
                {TAB_LABELS[tab]}
                <span className="rounded-full bg-board px-2 text-[12px] text-ink-2">{counts[tab]}</span>
              </Link>
            ))}
          </nav>

          <ReportFilters filter={filter} authors={authors} canManage={canManage} active={activeFilters(filter)} clearHref={listHref(filter, { q: "", kind: null, author: null })} />

          {reports.length === 0 ? (
            <EmptyPanel title="No reports yet" text="Write the first report after your next job. Talk to the assistant, or start one by hand.">
              {canCreate && <LinkButton href="/technical-reports/new" variant="primary">New report</LinkButton>}
            </EmptyPanel>
          ) : shown.length === 0 ? (
            <EmptyPanel title="No reports match" text={filter.tab === "all" ? "Change the search or remove a filter." : `None in ${TAB_LABELS[filter.tab]}. Try another status, or remove a filter.`}>
              <LinkButton href="/technical-reports">Show all reports</LinkButton>
            </EmptyPanel>
          ) : (
            <div className="overflow-hidden rounded-card border border-hairline bg-surface">
              <table className="w-full text-left text-[13px]">
                <caption className="sr-only">Reports, newest work first</caption>
                <thead className="max-md:sr-only"><tr className="border-b border-hairline bg-ground text-[12px] text-ink-2">
                  {["Report", "Client and site", "Type", "Work date", "Technician", "Units", "Status"].map((name) => <th key={name} scope="col" className="px-4 py-2.5 font-semibold">{name}</th>)}
                </tr></thead>
                <tbody className="max-md:block">
                  {shown.map((report) => (
                    <tr key={report.id} className="border-b border-hairline last:border-0 hover:bg-ground max-md:block max-md:px-0 max-md:py-2">
                      <td className={CELL}>
                        <Link href={`/technical-reports/${report.id}`} className="inline-flex min-h-11 items-center font-display text-[14px] font-bold text-action hover:underline lg:min-h-0">
                          {formatReportNumber(report.number)}{report.version > 1 ? ` v${report.version}` : ""}
                        </Link>
                      </td>
                      <td className={CELL}><span className={LABEL}>Client</span><span className="min-w-0 md:block"><span className="block truncate font-semibold">{report.clientName}</span>{report.siteAddress && <span className="block truncate text-[12px] text-ink-2">{report.siteAddress}</span>}</span></td>
                      <td className={CELL}><span className={LABEL}>Type</span>{KIND_LABELS[report.kind]}</td>
                      <td className={`${CELL} tabular-nums`}><span className={LABEL}>Work date</span>{date.format(new Date(report.workDate))}</td>
                      <td className={CELL}><span className={LABEL}>Technician</span>{report.authorName}</td>
                      <td className={CELL}><span className={LABEL}>Units</span>{report.unitCount}</td>
                      <td className={CELL}><span className={LABEL}>Status</span><StatusPill label={STATUS_LABELS[report.status]} tone={report.status === "draft" ? "attention" : "neutral"} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-[12px] text-ink-2">{shown.length} of {reports.length} {reports.length === 1 ? "report" : "reports"}. {canManage ? "You see every report in the company." : "You see only your own reports."}</p>
      </>
    </div>
  );
}
