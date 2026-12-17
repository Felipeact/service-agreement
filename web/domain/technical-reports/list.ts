import { KIND_LABELS, REPORT_KINDS, STATUS_LABELS, csvCell, formatReportNumber, type ReportKind, type ReportStatus } from "./index";

/**
 * How the reports list narrows: by status tab, by a search, by type and by technician. Kept pure so the page only reads the address and
 * shows the result. Anything in the address that is not valid is ignored, so a bad link shows the whole list, never an error.
 */

export const REPORT_TABS = ["all", "draft", "awaiting", "sent", "signed", "done"] as const;
export type ReportTab = (typeof REPORT_TABS)[number];

/** The tabs over the table on a desktop. */
export const DESKTOP_TABS = ["all", "draft", "awaiting", "sent", "signed"] as const satisfies readonly ReportTab[];
/** The segmented control on a phone (SP-10 mockup): Done is everything the client no longer has to act on. */
export const PHONE_TABS = ["all", "draft", "awaiting", "done"] as const satisfies readonly ReportTab[];

export const TAB_LABELS: Record<ReportTab, string> = { all: "All", draft: "Drafts", awaiting: "Awaiting confirmation", sent: "Sent", signed: "Signed", done: "Done" };
/** The shorter words of the phone's segmented control. */
export const PHONE_TAB_LABELS: Record<(typeof PHONE_TABS)[number], string> = { all: "All", draft: "Drafts", awaiting: "Awaiting", done: "Done" };

/** Which statuses each tab holds. "Signed" is signed on site or confirmed by the client; "Done" adds the ones sent with no sign-off. */
const TAB_STATUSES: Record<Exclude<ReportTab, "all">, ReportStatus[]> = {
  draft: ["draft"],
  awaiting: ["awaiting_confirmation"],
  sent: ["sent"],
  signed: ["signed_on_site", "confirmed"],
  done: ["sent", "signed_on_site", "confirmed"],
};

export type ReportRow = { number: number; version: number; status: ReportStatus; kind: ReportKind; clientName: string; siteAddress: string | null; authorName: string; workDate: string };

/** `from` and `to` are work dates (YYYY-MM-DD), both inclusive; `page` counts from 1. */
export type ReportFilter = { tab: ReportTab; q: string; kind: ReportKind | null; author: string | null; from: string | null; to: string | null; page: number };

/** Rows on one page of the list. */
export const REPORTS_PER_PAGE = 25;

/** A real calendar day written YYYY-MM-DD, or null. "2026-02-30" is not a day. Plain arithmetic, no clock (domain purity). */
export function parseDay(value: string | undefined): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? "");
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const days = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return days !== undefined && day >= 1 && day <= days && year >= 2000 ? (value as string) : null;
}

type Params = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export function parseReportFilter(params: Params): ReportFilter {
  const tab = first(params.status);
  const kind = first(params.kind);
  const author = first(params.author)?.trim().slice(0, 120);
  const page = Number.parseInt(first(params.page) ?? "", 10);
  return {
    tab: (REPORT_TABS as readonly string[]).includes(tab ?? "") ? (tab as ReportTab) : "all",
    q: (first(params.q) ?? "").trim().slice(0, 100),
    kind: (REPORT_KINDS as readonly string[]).includes(kind ?? "") ? (kind as ReportKind) : null,
    author: author ? author : null,
    from: parseDay(first(params.from)),
    to: parseDay(first(params.to)),
    page: Number.isInteger(page) && page >= 1 && page <= 10000 ? page : 1,
  };
}

/** True when the filter changes nothing. */
export const isUnfiltered = (filter: ReportFilter): boolean => filter.tab === "all" && filter.q === "" && filter.kind === null && filter.author === null && filter.from === null && filter.to === null;

const inTab = (row: ReportRow, tab: ReportTab) => tab === "all" || TAB_STATUSES[tab].includes(row.status);

/** The rows that match every part of the filter. The search looks at client, site, technician and the report number ("TR-0142" or "142"). */
export function filterReports<T extends ReportRow>(rows: T[], filter: ReportFilter): T[] {
  const needle = filter.q.toLowerCase();
  return rows.filter((row) => {
    if (!inTab(row, filter.tab)) return false;
    if (filter.kind && row.kind !== filter.kind) return false;
    if (filter.author && row.authorName !== filter.author) return false;
    const day = row.workDate.slice(0, 10);
    if (filter.from && day < filter.from) return false;
    if (filter.to && day > filter.to) return false;
    if (needle === "") return true;
    return [row.clientName, row.siteAddress ?? "", row.authorName, formatReportNumber(row.number)].some((text) => text.toLowerCase().includes(needle)) || String(row.number) === needle.replace(/^tr-?0*/, "");
  });
}

/** How many reports each tab holds, ignoring the other filters so the numbers do not jump around as someone searches. */
export function tabCounts(rows: ReportRow[]): Record<ReportTab, number> {
  return Object.fromEntries(REPORT_TABS.map((tab) => [tab, rows.filter((row) => inTab(row, tab)).length])) as Record<ReportTab, number>;
}

/** The distinct technicians in the list, for the technician filter. */
export const authorsOf = (rows: ReportRow[]): string[] => [...new Set(rows.map((row) => row.authorName))].sort((a, b) => a.localeCompare(b));

/** The query string of a filter, without the defaults, so a link holds only what is set. `page` is left out unless asked for. */
export function filterQuery(filter: ReportFilter, withPage = false): string {
  const query = new URLSearchParams();
  if (filter.tab !== "all") query.set("status", filter.tab);
  if (filter.q) query.set("q", filter.q);
  if (filter.kind) query.set("kind", filter.kind);
  if (filter.author) query.set("author", filter.author);
  if (filter.from) query.set("from", filter.from);
  if (filter.to) query.set("to", filter.to);
  if (withPage && filter.page > 1) query.set("page", String(filter.page));
  return query.toString();
}

/** One page of rows, and how many pages there are. A page past the end shows the last one. */
export function pageOf<T>(rows: T[], page: number, size = REPORTS_PER_PAGE): { rows: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(Math.max(1, page), pages);
  return { rows: rows.slice((current - 1) * size, current * size), page: current, pages };
}

export type MonthTotals = { month: number; signed: number; awaiting: number; drafts: number };

/**
 * This month at a glance, by work date in the company's calendar (America/Vancouver): reports written, signed on site or confirmed,
 * waiting for the client, and drafts. `today` is YYYY-MM-DD, passed in so the rule stays pure.
 */
export function monthTotals(rows: Pick<ReportRow, "status" | "workDate">[], today: string): MonthTotals {
  const month = today.slice(0, 7);
  const inMonth = rows.filter((row) => row.workDate.slice(0, 7) === month);
  return {
    month: inMonth.length,
    signed: inMonth.filter((row) => row.status === "signed_on_site" || row.status === "confirmed").length,
    awaiting: inMonth.filter((row) => row.status === "awaiting_confirmation").length,
    drafts: inMonth.filter((row) => row.status === "draft").length,
  };
}

const LIST_CSV_HEADER = ["report", "version", "status", "work_date", "type", "client", "site", "technician", "units"];

/** The list as a spreadsheet, one row per report, every cell formula-safe. */
export function reportListCsv(rows: (ReportRow & { unitCount: number })[]): string {
  const lines = rows.map((row) => [formatReportNumber(row.number), row.version, STATUS_LABELS[row.status], row.workDate.slice(0, 10), KIND_LABELS[row.kind], row.clientName, row.siteAddress, row.authorName, row.unitCount]);
  return [LIST_CSV_HEADER, ...lines].map((line) => line.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/** The most reports one bulk PDF download may hold, so one request stays a reasonable size. */
export const BULK_PDF_MAX = 25;

/** The report ids of a bulk download: valid UUIDs, each once, at most `BULK_PDF_MAX`; null when there are none or too many. */
export function parseBulkIds(value: string | null): string[] | null {
  const ids = [...new Set((value ?? "").split(",").map((id) => id.trim().toLowerCase()).filter((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)))];
  return ids.length === 0 || ids.length > BULK_PDF_MAX ? null : ids;
}

/** One day's reports on the phone list: "Today", "Yesterday", or the weekday and date. */
export type DayGroup<T> = { day: string; label: string; rows: T[] };

/**
 * The phone list groups reports by work date, in the order they come (newest first), so the technician scans by day like a native
 * inbox. `today` is YYYY-MM-DD in the company's calendar; a work date may be a day or a full timestamp, only its date counts.
 */
export function groupByDay<T extends Pick<ReportRow, "workDate">>(rows: T[], today: string): DayGroup<T>[] {
  const dayStart = (day: string) => Date.parse(`${day}T00:00:00Z`);
  const format = (day: string, withYear: boolean) => new Intl.DateTimeFormat("en-CA", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC", ...(withYear ? { year: "numeric" } : {}) }).format(dayStart(day));
  const label = (day: string) => (day === today ? "Today" : dayStart(day) === dayStart(today) - 86_400_000 ? "Yesterday" : format(day, day.slice(0, 4) !== today.slice(0, 4)));
  const groups: DayGroup<T>[] = [];
  for (const row of rows) {
    const day = row.workDate.slice(0, 10);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.rows.push(row);
    else groups.push({ day, label: label(day), rows: [row] });
  }
  return groups;
}
