import { REPORT_KINDS, formatReportNumber, type ReportKind, type ReportStatus } from "./index";

/**
 * How the reports list narrows: by status tab, by a search, by type and by technician. Kept pure so the page only reads the address and
 * shows the result. Anything in the address that is not valid is ignored, so a bad link shows the whole list, never an error.
 */

export const REPORT_TABS = ["all", "draft", "awaiting", "sent", "signed"] as const;
export type ReportTab = (typeof REPORT_TABS)[number];

export const TAB_LABELS: Record<ReportTab, string> = { all: "All", draft: "Drafts", awaiting: "Awaiting confirmation", sent: "Sent", signed: "Signed" };

/** Which statuses each tab holds. "Signed" is signed on site or confirmed by the client. */
const TAB_STATUSES: Record<Exclude<ReportTab, "all">, ReportStatus[]> = {
  draft: ["draft"],
  awaiting: ["awaiting_confirmation"],
  sent: ["sent"],
  signed: ["signed_on_site", "confirmed"],
};

export type ReportRow = { number: number; version: number; status: ReportStatus; kind: ReportKind; clientName: string; siteAddress: string | null; authorName: string };

export type ReportFilter = { tab: ReportTab; q: string; kind: ReportKind | null; author: string | null };

type Params = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export function parseReportFilter(params: Params): ReportFilter {
  const tab = first(params.status);
  const kind = first(params.kind);
  const author = first(params.author)?.trim().slice(0, 120);
  return {
    tab: (REPORT_TABS as readonly string[]).includes(tab ?? "") ? (tab as ReportTab) : "all",
    q: (first(params.q) ?? "").trim().slice(0, 100),
    kind: (REPORT_KINDS as readonly string[]).includes(kind ?? "") ? (kind as ReportKind) : null,
    author: author ? author : null,
  };
}

/** True when the filter changes nothing. */
export const isUnfiltered = (filter: ReportFilter): boolean => filter.tab === "all" && filter.q === "" && filter.kind === null && filter.author === null;

const inTab = (row: ReportRow, tab: ReportTab) => tab === "all" || TAB_STATUSES[tab].includes(row.status);

/** The rows that match every part of the filter. The search looks at client, site, technician and the report number ("TR-0142" or "142"). */
export function filterReports<T extends ReportRow>(rows: T[], filter: ReportFilter): T[] {
  const needle = filter.q.toLowerCase();
  return rows.filter((row) => {
    if (!inTab(row, filter.tab)) return false;
    if (filter.kind && row.kind !== filter.kind) return false;
    if (filter.author && row.authorName !== filter.author) return false;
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
