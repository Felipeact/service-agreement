import { describe, expect, test } from "vitest";
import { BULK_PDF_MAX, authorsOf, groupByDay, filterQuery, filterReports, isUnfiltered, monthTotals, pageOf, parseBulkIds, parseDay, parseReportFilter, reportListCsv, tabCounts, type ReportRow } from "./list";

const row = (over: Partial<ReportRow>): ReportRow => ({ number: 142, version: 1, status: "draft", kind: "preventive_maintenance", clientName: "Tidewater Hotel", siteAddress: "1200 Harbour Rd", authorName: "Marcus Lee", workDate: "2026-12-10", ...over });
const rows = [
  row({}),
  row({ number: 141, status: "sent", kind: "diagnostic", clientName: "Bayview Dental", siteAddress: "88 Kingsway", authorName: "Priya Nair" }),
  row({ number: 140, status: "confirmed", clientName: "Harbourline Foods", siteAddress: null }),
  row({ number: 139, status: "awaiting_confirmation", authorName: "Priya Nair" }),
];

describe("parseReportFilter", () => {
  test("reads what is valid and ignores what is not", () => {
    expect(parseReportFilter({ status: "finished", q: " harbour ", kind: "diagnostic", author: "Priya Nair" })).toEqual({ tab: "finished", q: "harbour", kind: "diagnostic", author: "Priya Nair", from: null, to: null, page: 1 });
    expect(parseReportFilter({ status: "nope", kind: "x", q: ["a", "b"] })).toEqual({ tab: "all", q: "a", kind: null, author: null, from: null, to: null, page: 1 });
    expect(isUnfiltered(parseReportFilter({}))).toBe(true);
    // The signing tabs are gone (SP-20): an old link to one shows the whole list.
    expect(parseReportFilter({ status: "signed" }).tab).toBe("all");
    expect(parseReportFilter({ status: "awaiting" }).tab).toBe("all");
  });
});

describe("filterReports", () => {
  const f = (params: Record<string, string>) => filterReports(rows, parseReportFilter(params)).map((r) => r.number);
  test("narrows by tab, type and technician", () => {
    expect(f({ status: "draft" })).toEqual([142]);
    expect(f({ status: "finished" })).toEqual([141, 140, 139]);
    expect(f({ kind: "diagnostic" })).toEqual([141]);
    expect(f({ author: "Priya Nair" })).toEqual([141, 139]);
  });
  test("searches client, site, technician and report number", () => {
    expect(f({ q: "bayview" })).toEqual([141]);
    expect(f({ q: "kingsway" })).toEqual([141]);
    expect(f({ q: "tr-0140" })).toEqual([140]);
    expect(f({ q: "139" })).toEqual([139]);
    expect(f({ q: "zzz" })).toEqual([]);
  });
});

describe("tabCounts and authorsOf", () => {
  test("counts every tab and lists each technician once", () => {
    expect(tabCounts(rows)).toEqual({ all: 4, draft: 1, finished: 3, archived: 0 });
    // An archived report leaves All and Finished and shows only under Archived (SP-19).
    const withArchived = [...rows, row({ number: 138, status: "sent", archived: true })];
    expect(tabCounts(withArchived)).toEqual({ all: 4, draft: 1, finished: 3, archived: 1 });
    expect(filterReports(withArchived, parseReportFilter({ status: "archived" })).map((r) => r.number)).toEqual([138]);
    expect(authorsOf(rows)).toEqual(["Marcus Lee", "Priya Nair"]);
  });
});

describe("dates, pages and totals", () => {
  test("parseDay keeps only real calendar days", () => {
    expect(parseDay("2026-12-14")).toBe("2026-12-14");
    expect(parseDay("2026-02-30")).toBeNull();
    expect(parseDay("14/12/2026")).toBeNull();
    expect(parseDay(undefined)).toBeNull();
  });

  test("a date range keeps work dates inside it, both ends included, and a bad page falls back to 1", () => {
    const dated = [row({ number: 1, workDate: "2026-11-30" }), row({ number: 2, workDate: "2026-12-01" }), row({ number: 3, workDate: "2026-12-31T00:00:00Z" })];
    const filter = parseReportFilter({ from: "2026-12-01", to: "2026-12-31", page: "-3" });
    expect(filterReports(dated, filter).map((item) => item.number)).toEqual([2, 3]);
    expect(filter.page).toBe(1);
    expect(isUnfiltered(filter)).toBe(false);
  });

  test("filterQuery writes only what is set, and the page only when asked", () => {
    const filter = parseReportFilter({ status: "finished", from: "2026-12-01", page: "3" });
    expect(filterQuery(filter)).toBe("status=finished&from=2026-12-01");
    expect(filterQuery(filter, true)).toBe("status=finished&from=2026-12-01&page=3");
  });

  test("pageOf cuts pages and keeps a page past the end on the last one", () => {
    const many = Array.from({ length: 30 }, (_, index) => index);
    expect(pageOf(many, 1, 25)).toEqual({ rows: many.slice(0, 25), page: 1, pages: 2 });
    expect(pageOf(many, 9, 25)).toEqual({ rows: many.slice(25), page: 2, pages: 2 });
    expect(pageOf([], 1, 25)).toEqual({ rows: [], page: 1, pages: 1 });
  });

  test("monthTotals counts this month by work date: written, finished, drafts", () => {
    const month = [row({ status: "draft" }), row({ status: "signed_on_site" }), row({ status: "confirmed" }), row({ status: "awaiting_confirmation" }), row({ status: "sent", workDate: "2026-11-28" })];
    expect(monthTotals(month, "2026-12-14")).toEqual({ month: 4, finished: 3, drafts: 1 });
  });

  test("reportListCsv writes one formula-safe row per report", () => {
    const csv = reportListCsv([{ ...row({ clientName: "=HYPERLINK(1)" }), unitCount: 2 }]);
    const [header, line] = csv.trim().split("\r\n");
    expect(header).toBe("report,version,status,work_date,type,client,site,technician,units");
    expect(line).toContain("'=HYPERLINK(1)");
    expect(line?.startsWith("TR-")).toBe(true);
  });

  test("parseBulkIds keeps valid ids once each and refuses none or too many", () => {
    const id = "0b6f4c2d-1e3a-4f5b-8c7d-9e0a1b2c3d4e";
    expect(parseBulkIds(`${id},${id.toUpperCase()},nope`)).toEqual([id]);
    expect(parseBulkIds("")).toBeNull();
    const tooMany = Array.from({ length: BULK_PDF_MAX + 1 }, (_, index) => `0b6f4c2d-1e3a-4f5b-8c7d-${String(index).padStart(12, "0")}`).join(",");
    expect(parseBulkIds(tooMany)).toBeNull();
  });
});

describe("groupByDay (SP-10 phone list)", () => {
  const at = (workDate: string, id: string) => ({ workDate, id });
  test("keeps the order and labels today, yesterday and older days", () => {
    const groups = groupByDay([at("2026-12-17", "a"), at("2026-12-17", "b"), at("2026-12-16T15:00:00Z", "c"), at("2026-12-12", "d")], "2026-12-17");
    expect(groups.map((group) => [group.label, group.rows.map((row) => row.id)])).toEqual([
      ["Today", ["a", "b"]],
      ["Yesterday", ["c"]],
      ["Sat, Dec 12", ["d"]],
    ]);
  });
  test("names the year of a day from another year, and crosses a month edge for yesterday", () => {
    expect(groupByDay([at("2026-02-28", "a")], "2026-03-01")[0]!.label).toBe("Yesterday");
    expect(groupByDay([at("2025-12-30", "a")], "2026-12-17")[0]!.label).toContain("2025");
  });
  test("an empty page has no groups", () => {
    expect(groupByDay([], "2026-12-17")).toEqual([]);
  });
});
