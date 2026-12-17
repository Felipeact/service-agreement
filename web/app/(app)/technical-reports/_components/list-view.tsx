import Link from "next/link";
import type { ReportSummary } from "@/application/ports";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyPanel } from "@/components/ui/empty-panel";
import { LinkButton } from "@/components/ui/link-button";
import { BadgeCheck, ClipboardList, Download, FilePen } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { KIND_LABELS } from "@/domain/technical-reports";
import { DESKTOP_TABS, PHONE_TABS, PHONE_TAB_LABELS, REPORTS_PER_PAGE, TAB_LABELS, authorsOf, filterQuery, filterReports, groupByDay, monthTotals, pageOf, tabCounts, type ReportFilter } from "@/domain/technical-reports/list";
import { ReportCards } from "./report-cards";
import { archiveReportAction, deleteDraftAction, restoreReportAction } from "../_actions/shelf";
import { ReportTable } from "./report-table";
import { ReportFilters, type ActiveFilter } from "./report-filters";
import { InstallAppBanner } from "@/components/shell/install-app";
import { PhoneLeftovers } from "./phone-leftovers";

/** The module is not on for this company: no data, a plain way to ask for it. */
export function ModuleOff() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Field Reports" />
      <EmptyPanel title="Field Reports is not switched on" text="This module is added by our team. Ask your account owner to contact sales to turn it on." />
    </div>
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

/** This month at a glance. Each card opens the list narrowed to what it counts, so a number is never a dead end. */
function MonthCards({ reports, today }: { reports: ReportSummary[]; today: string }) {
  const totals = monthTotals(reports, today);
  const month = { from: `${today.slice(0, 7)}-01`, to: today, q: "", kind: null, author: null, page: 1 };
  const cards = [
    { label: "Reports this month", value: totals.month, href: listHref({ ...month, tab: "all" }, {}), icon: ClipboardList, tone: "bg-board text-ink-nav" },
    { label: "Finished", value: totals.finished, href: listHref({ ...month, tab: "finished" }, {}), icon: BadgeCheck, tone: "bg-pill-in-progress text-action" },
    { label: "Drafts", value: totals.drafts, href: listHref({ ...month, tab: "draft" }, {}), icon: FilePen, tone: "bg-board text-ink-nav" },
  ];
  return (
    <ul aria-label="This month" className="grid grid-cols-3 gap-3 max-lg:hidden">
      {cards.map(({ label, value, href, icon: Icon, tone }) => (
        <li key={label}>
          <Link href={href} className="flex h-full items-start justify-between gap-2 rounded-card border border-hairline bg-surface p-4 shadow-card transition-colors hover:border-line-strong">
            <span className="flex flex-col">
              <span className="text-label-sm font-medium text-ink-2">{label}</span>
              <span className="text-headline-lg leading-9 font-extrabold tabular-nums">{value}</span>
            </span>
            <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center rounded-control ${tone}`}><Icon className="size-5" /></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** This month on a phone (SP-10 mockup): small chips that scroll sideways, each opening the list narrowed to what it counts. */
function MonthChips({ reports, today }: { reports: ReportSummary[]; today: string }) {
  const totals = monthTotals(reports, today);
  const month = { from: `${today.slice(0, 7)}-01`, to: today, q: "", kind: null, author: null, page: 1 };
  const chips = [
    { label: "this month", value: totals.month, tab: "all" as const, tone: "border-hairline bg-surface text-ink" },
    { label: "finished", value: totals.finished, tab: "finished" as const, tone: "border-pill-completed-border bg-pill-completed text-pill-completed-ink" },
    { label: totals.drafts === 1 ? "draft" : "drafts", value: totals.drafts, tab: "draft" as const, tone: "border-hairline bg-surface text-ink" },
  ];
  return (
    <ul aria-label="This month" className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] lg:hidden">
      {chips.map((chip) => (
        <li key={chip.label} className="shrink-0">
          <Link href={listHref({ ...month, tab: chip.tab }, {})} className={`inline-flex min-h-11 items-center gap-1 rounded-full border px-3.5 text-body-md ${chip.tone}`}>
            <span className="font-bold tabular-nums">{chip.value}</span> {chip.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The status control on a phone: three segments that fit the width, All, Drafts and Finished. */
function PhoneTabs({ filter }: { filter: ReportFilter }) {
  return (
    <nav aria-label="Report status" className="grid grid-cols-3 gap-0.5 rounded-control bg-board p-[3px] lg:hidden">
      {PHONE_TABS.map((tab) => {
        const isOn = filter.tab === tab;
        return (
          <Link key={tab} href={listHref(filter, { tab })} replace scroll={false} aria-current={isOn ? "page" : undefined} className={`inline-flex min-h-11 items-center justify-center rounded-[9px] text-body-md font-semibold ${isOn ? "bg-surface text-ink shadow-card" : "text-ink-2"}`}>
            {PHONE_TAB_LABELS[tab]}
          </Link>
        );
      })}
    </nav>
  );
}

/** Page links under the table: previous, the page numbers around this one, next. Hidden when everything fits on one page. */
function Pager({ filter, page, pages }: { filter: ReportFilter; page: number; pages: number }) {
  if (pages <= 1) return null;
  const numbers = Array.from({ length: pages }, (_, index) => index + 1).filter((number) => number === 1 || number === pages || Math.abs(number - page) <= 1);
  const cell = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-control border px-3 text-body-md font-semibold lg:min-h-9 lg:min-w-9";
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center gap-1.5">
      {page > 1 ? <Link href={listHref(filter, { page: page - 1 })} className={`${cell} border-field bg-surface`}>Previous</Link> : <span aria-disabled="true" className={`${cell} border-hairline text-ink-2`}>Previous</span>}
      {numbers.map((number, index) => (
        <span key={number} className="flex items-center gap-1.5">
          {index > 0 && number - numbers[index - 1]! > 1 && <span aria-hidden="true" className="px-1 text-ink-2">…</span>}
          <Link href={listHref(filter, { page: number })} aria-current={number === page ? "page" : undefined} aria-label={`Page ${number}`} className={`${cell} ${number === page ? "border-action bg-action text-white" : "border-field bg-surface"}`}>{number}</Link>
        </span>
      ))}
      {page < pages ? <Link href={listHref(filter, { page: page + 1 })} className={`${cell} border-field bg-surface`}>Next</Link> : <span aria-disabled="true" className={`${cell} border-hairline text-ink-2`}>Next</span>}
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
 * table of 25 a page that becomes stacked cards on a phone. Owners and admins also export the list as CSV and download PDFs, one or a
 * zip of the ones they tick. Technicians see only their own reports, so they get no technician filter and no exports.
 */
export function ReportListView({ reports, filter, canCreate, canManage = false, today }: ListProps) {
  const counts = tabCounts(reports);
  const shown = filterReports(reports, filter);
  const authors = authorsOf(reports);
  const current = pageOf(shown, filter.page);
  const query = filterQuery(filter);
  return (
    <div className="flex flex-col gap-4">
      <div className="max-lg:hidden">
        <PageHeader
          title="Field Reports"
          subtitle={canManage ? "Review field reports, email them to clients and download PDFs." : "What was done on site, ready to finish."}
          action={
            canManage && reports.length > 0 ? (
              <a href={`/technical-reports/export.csv${query ? `?${query}` : ""}`} download className={buttonClass("secondary")}>
                <Download aria-hidden="true" className="size-4" />Export CSV
              </a>
            ) : undefined
          }
        />
      </div>
      {canCreate && <div className="max-lg:hidden"><InstallAppBanner /></div>}
      {reports.length > 0 && <MonthCards reports={reports} today={today} />}
      <nav aria-label="Report status" className="-mb-px flex gap-1 overflow-x-auto border-b border-hairline max-lg:hidden">
        {DESKTOP_TABS.map((tab) => (
          <Link key={tab} href={listHref(filter, { tab })} aria-current={filter.tab === tab ? "page" : undefined} className={`inline-flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-body-md font-semibold ${filter.tab === tab ? "border-action text-action" : "border-transparent text-ink-nav hover:text-ink"}`}>
            {TAB_LABELS[tab]}
            <span className="rounded-full bg-board px-2 text-label-sm text-ink-2">{counts[tab]}</span>
          </Link>
        ))}
      </nav>

      <ReportFilters filter={filter} authors={authors} canManage={canManage} active={activeFilters(filter)} clearHref={listHref(filter, { q: "", kind: null, author: null, from: null, to: null })} />
      {/* Phone order, as in the mockup: search, the status segments, this month, then what is left on the phone. */}
      <PhoneTabs filter={filter} />
      {reports.length > 0 && <MonthChips reports={reports} today={today} />}
      {canCreate && <PhoneLeftovers />}

      {reports.length === 0 ? (
        <EmptyPanel title="No reports yet" text="Write the first report after your next job. Talk to the assistant, or start one by hand.">
          {canCreate && <LinkButton href="/technical-reports/new" variant="primary">New report</LinkButton>}
        </EmptyPanel>
      ) : shown.length === 0 ? (
        <EmptyPanel title="No reports match" text={filter.tab === "all" ? "Change the search, the dates or remove a filter." : `None in ${TAB_LABELS[filter.tab]}. Try another status, or remove a filter.`}>
          <LinkButton href="/technical-reports">Show all reports</LinkButton>
        </EmptyPanel>
      ) : (
        <>
          {/* Phones and tablets get day-grouped cards; from 1024px the table, with selection and downloads for owners and admins. */}
          <ReportCards groups={groupByDay(current.rows, today)} shelf={{ deleteDraft: deleteDraftAction, archive: archiveReportAction, restore: restoreReportAction }} />
          <div className="max-lg:hidden">
            <ReportTable reports={current.rows} canExport={canManage} />
          </div>
        </>
      )}
      {/* On a phone, Archived sits under the list so the three status segments still fit the width (SP-19). */}
      {(counts.archived > 0 || filter.tab === "archived") && (
        <div className="flex justify-center lg:hidden">
          <Link href={listHref(filter, { tab: filter.tab === "archived" ? "all" : "archived" })} replace scroll={false} className="inline-flex min-h-11 items-center px-3 text-body-md font-semibold text-action">
            {filter.tab === "archived" ? "Back to all reports" : `Archived (${counts.archived})`}
          </Link>
        </div>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <p className="text-label-sm text-ink-2 max-lg:sr-only sm:mr-auto">
          {shown.length === 0 ? `0 of ${reports.length}` : `${(current.page - 1) * REPORTS_PER_PAGE + 1}–${(current.page - 1) * REPORTS_PER_PAGE + current.rows.length} of ${shown.length}`} {shown.length === 1 ? "report" : "reports"}
          {shown.length !== reports.length ? ` (${reports.length} in all)` : ""}. {canManage ? "You see every report in the company." : "You see only your own reports."}
        </p>
        <Pager filter={filter} page={current.page} pages={current.pages} />
      </div>
    </div>
  );
}
