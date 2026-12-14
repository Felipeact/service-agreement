import { describe, expect, test } from "vitest";
import { authorsOf, filterReports, isUnfiltered, parseReportFilter, tabCounts, type ReportRow } from "./list";

const row = (over: Partial<ReportRow>): ReportRow => ({ number: 142, version: 1, status: "draft", kind: "preventive_maintenance", clientName: "Tidewater Hotel", siteAddress: "1200 Harbour Rd", authorName: "Marcus Lee", ...over });
const rows = [
  row({}),
  row({ number: 141, status: "sent", kind: "diagnostic", clientName: "Bayview Dental", siteAddress: "88 Kingsway", authorName: "Priya Nair" }),
  row({ number: 140, status: "confirmed", clientName: "Harbourline Foods", siteAddress: null }),
  row({ number: 139, status: "awaiting_confirmation", authorName: "Priya Nair" }),
];

describe("parseReportFilter", () => {
  test("reads what is valid and ignores what is not", () => {
    expect(parseReportFilter({ status: "signed", q: " harbour ", kind: "diagnostic", author: "Priya Nair" })).toEqual({ tab: "signed", q: "harbour", kind: "diagnostic", author: "Priya Nair" });
    expect(parseReportFilter({ status: "nope", kind: "x", q: ["a", "b"] })).toEqual({ tab: "all", q: "a", kind: null, author: null });
    expect(isUnfiltered(parseReportFilter({}))).toBe(true);
  });
});

describe("filterReports", () => {
  const f = (params: Record<string, string>) => filterReports(rows, parseReportFilter(params)).map((r) => r.number);
  test("narrows by tab, type and technician", () => {
    expect(f({ status: "draft" })).toEqual([142]);
    expect(f({ status: "signed" })).toEqual([140]);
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
    expect(tabCounts(rows)).toEqual({ all: 4, draft: 1, awaiting: 1, sent: 1, signed: 1 });
    expect(authorsOf(rows)).toEqual(["Marcus Lee", "Priya Nair"]);
  });
});
