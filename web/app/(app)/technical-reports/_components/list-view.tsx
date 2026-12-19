import Link from "next/link";
import type { ReportSummary } from "@/application/ports";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyPanel } from "@/components/ui/empty-panel";
import { KIND_LABELS } from "@/domain/technical-reports";
import { DESKTOP_TABS, REPORTS_PER_PAGE, TAB_LABELS, authorsOf, filterQuery, filterReports, monthTotals, pageOf, tabCounts, type ReportFilter } from "@/domain/technical-reports/list";
import { ReportTable } from "./report-table";
import { ReportRows } from "./report-rows";
import { ReportFilters, type ActiveFilter } from "./report-filters";
import { InstallAppBanner } from "@/components/shell/install-app";
import { PhoneLeftovers } from "./phone-leftovers";

/** The module is not on for this company: no data, a plain way to ask for it. */
export function ModuleOff() {
  return (
    <>
      <PageHeader title="Field reports" />
      <EmptyPanel title="Field Reports is not switched on" text="This module is added by our team. Ask your account owner to contact sales to turn it on." />
    </>
  );
}

/** The address of the list with part of the filter changed, keeping the rest. A change of filter goes back to page 1. */
function listHref(filter: ReportFilter, change: Partial<ReportFilter>): string {
  const next = { ...filter, page: 1, ...change };
  const text = filterQuery(next, true);
  return text ? `/technical-reports?${text}` : "/technical-reports";
}

const shortDay = new Intl.DateTimeFormat("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
const dayLabel = (day: string) => shortDay.format(new Date(`${day}T00:00:00Z`));

/** The filters that are on besides the tab, each with the address of the list without it. */
function activeFilters(filter: ReportFilter): ActiveFilter[] {
  const dates = filter.from && filter.to ? `${dayLabel(filter.from)} to ${dayLabel(filter.to)}` : filter.from ? `From ${dayLabel(filter.from)}` : filter.to ? `Until ${dayLabel(filter.to)}` : null;
  return [
    ...(filter.q ? [{ label: `"${filter.q}"`, removeHref: listHref(filter, { q: "" }) }] : []),
    ...(filter.kind ? [{ label: KIND_LABELS[filter.kind], removeHref: listHref(filter, { kind: null }) }] : []),
    ...(filter.author ? [{ label: filter.author, removeHref: listHref(filter, { author: null }) }] : []),
    ...(dates ? [{ label: dates, removeHref: listHref(filter, { from: null, to: null }) }] : []),
  ];
}

/** This month at a glance, as the mockup's tiles. Each opens the list narrowed to what it counts, so a number is never a dead end. */
function MonthCards({ reports, today }: { reports: ReportSummary[]; today: string }) {
  const totals = monthTotals(reports, today);
  const month = { from: `${today.slice(0, 7)}-01`, to: today, q: "", kind: null, author: null, page: 1 };
  const cards = [
    { label: "Written", value: totals.month, note: "This month", href: listHref({ ...month, tab: "all" }, {}) },
    { label: "Finished", value: totals.finished, note: "Ready for the office", href: listHref({ ...month, tab: "finished" }, {}) },
    { label: "Drafts", value: totals.drafts, note: "Still being written", href: listHref({ ...month, tab: "draft" }, {}) },
  ];
  return (
    <ul aria-label="This month" className="tiles m-0 list-none p-0">
      {cards.map(({ label, value, note, href }) => (
        <li key={label} className="contents">
          <Link href={href} className="tile">
            <small>{label}</small>
            <b>{value}</b>
            <span className="d">{note}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Page links under the table: previous, the page numbers around this one, next. Hidden when everything fits on one page. */
function Pager({ filter, page, pages }: { filter: ReportFilter; page: number; pages: number }) {
  if (pages <= 1) return null;
  const numbers = Array.from({ length: pages }, (_, index) => index + 1).filter((number) => number === 1 || number === pages || Math.abs(number - page) <= 1);
  const cell = "btn sm min-w-11";
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center gap-1.5">
      {page > 1 ? <Link href={listHref(filter, { page: page - 1 })} className={`${cell} white`}>Previous</Link> : <span aria-disabled="true" className={`${cell} white opacity-50`}>Previous</span>}
      {numbers.map((number, index) => (
        <span key={number} className="flex items-center gap-1.5">
          {index > 0 && number - numbers[index - 1]! > 1 && <span aria-hidden="true" className="px-1 text-ink-2">…</span>}
          <Link href={listHref(filter, { page: number })} aria-current={number === page ? "page" : undefined} aria-label={`Page ${number}`} className={`${cell} ${number === page ? "dark" : "white"}`}>{number}</Link>
        </span>
      ))}
      {page < pages ? <Link href={listHref(filter, { page: page + 1 })} className={`${cell} white`}>Next</Link> : <span aria-disabled="true" className={`${cell} white opacity-50`}>Next</span>}
    </nav>
  );
}

type ListProps = {
  reports: ReportSummary[];
  filter: ReportFilter;
  canCreate: boolean;
  /** Owner or admin: every technician's reports, the technician filter, and the exports. */
  canManage?: boolean;
  /** Today in the company's calendar, YYYY-MM-DD, for the month totals. */
  today: string;
};

/**
 * The reports the member may read: this month's totals, status tabs with counts, search, type, technician and date filters, and a
 * table of 25 a page; on a phone or tablet the page is grouped rows by work day instead (SP-21). Owners and admins also export the list as CSV and download PDFs, one or a
 * zip of the ones they tick. Technicians see only their own reports, so they get no technician filter and no exports.
 */
export function ReportListView({ reports, filter, canCreate, canManage = false, today }: ListProps) {
  const counts = tabCounts(reports);
  const shown = filterReports(reports, filter);
  const authors = authorsOf(reports);
  const current = pageOf(shown, filter.page);
  const query = filterQuery(filter);
  const monthName = new Intl.DateTimeFormat("en-CA", { month: "long", timeZone: "UTC" }).format(new Date(`${today.slice(0, 7)}-01T00:00:00Z`));
  const monthCount = monthTotals(reports, today).month;
  return (
    <>
      <PageHeader
        title="Field reports"
        subtitle={`${monthName} · ${monthCount} ${monthCount === 1 ? "report" : "reports"}`}
        action={
          <>
            {canManage && reports.length > 0 && (
              <a href={`/technical-reports/export.csv${query ? `?${query}` : ""}`} download className="btn white sm">
                Export CSV
              </a>
            )}
            {canCreate && (
              <Link href="/technical-reports/new" className="btn dark sm">
                New report
              </Link>
            )}
          </>
        }
      />
      {canCreate && <InstallAppBanner />}
      {reports.length > 0 && <MonthCards reports={reports} today={today} />}
      <div className="filters flex flex-wrap items-center gap-2">
        <nav aria-label="Report status" className="seg seg-links max-w-full overflow-x-auto [scrollbar-width:none]">
          {DESKTOP_TABS.map((tab) => (
            <Link key={tab} href={listHref(filter, { tab })} replace scroll={false} aria-current={filter.tab === tab ? "page" : undefined}>
              {TAB_LABELS[tab]}
              <span className="ml-1.5 text-[var(--ink3)]">{counts[tab]}</span>
            </Link>
          ))}
        </nav>
      </div>

      <ReportFilters filter={filter} authors={authors} canManage={canManage} active={activeFilters(filter)} clearHref={listHref(filter, { q: "", kind: null, author: null, from: null, to: null })} />
      {canCreate && <PhoneLeftovers />}

      {reports.length === 0 ? (
        <EmptyPanel title="No reports yet" text="Write the first report after your next job. Talk to the assistant, or start one by hand.">
          {canCreate && (
            <Link href="/technical-reports/new" className="btn dark sm">
              New report
            </Link>
          )}
        </EmptyPanel>
      ) : shown.length === 0 ? (
        <EmptyPanel title="No reports match" text={filter.tab === "all" ? "Change the search, the dates or remove a filter." : `None in ${TAB_LABELS[filter.tab]}. Try another status, or remove a filter.`}>
          <Link href="/technical-reports" className="btn white sm">
            Show all reports
          </Link>
        </EmptyPanel>
      ) : (
        <>
          <div className="max-lg:hidden">
            <ReportTable reports={current.rows} canExport={canManage} />
          </div>
          <ReportRows reports={current.rows} today={today} />
        </>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <p className="m-0 text-[13px] text-[var(--ink3)] sm:mr-auto">
          {shown.length === 0 ? `0 of ${reports.length}` : `${(current.page - 1) * REPORTS_PER_PAGE + 1}–${(current.page - 1) * REPORTS_PER_PAGE + current.rows.length} of ${shown.length}`} {shown.length === 1 ? "report" : "reports"}
          {shown.length !== reports.length ? ` (${reports.length} in all)` : ""}. {canManage ? "You see every report in the company." : "You see only your own reports."}
        </p>
        <Pager filter={filter} page={current.page} pages={current.pages} />
      </div>
    </>
  );
}
