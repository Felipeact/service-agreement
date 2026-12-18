import { describe, expect, test, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabaseAgreementSearch, supabaseCustomerSearch, supabaseTechnicalReportSearch } from "./search";

/** A client whose rpc answers with `data`, recording what each call asked. */
function rpcClient(data: unknown, error: { code: string; message: string } | null = null) {
  const rpc = vi.fn(async () => ({ data, error }));
  return { client: { rpc } as unknown as SupabaseClient<Database>, rpc };
}

const customerRow = (id: string) => ({ id, name: `Customer ${id}`, primary_contact: "Pat", primary_email: null, primary_phone: "555", site_count: 2, agreement_count: 3, annual_cents: "119999" });

describe("supabaseCustomerSearch", () => {
  test("asks for one row more than the page and reports the next page", async () => {
    const { client, rpc } = rpcClient([customerRow("a"), customerRow("b"), customerRow("c")]);
    const page = await supabaseCustomerSearch(client).search("north", { limit: 2, offset: 4 });
    expect(rpc).toHaveBeenCalledWith("search_customers", { p_query: "north", p_limit: 3, p_offset: 4 });
    expect(page.hasMore).toBe(true);
    expect(page.rows.map((row) => row.id)).toEqual(["a", "b"]);
    expect(page.rows[0]).toEqual({ id: "a", name: "Customer a", primaryContact: "Pat", primaryEmail: null, primaryPhone: "555", siteCount: 2, agreementCount: 3, annualCents: 119999 });
  });

  test("a short page has no next page, and a database error throws", async () => {
    expect((await supabaseCustomerSearch(rpcClient([customerRow("a")]).client).search("", { limit: 2, offset: 0 })).hasMore).toBe(false);
    await expect(supabaseCustomerSearch(rpcClient(null, { code: "XX000", message: "down" }).client).search("", { limit: 2, offset: 0 })).rejects.toThrow("XX000");
  });

  test("findActiveByName returns the match or null", async () => {
    const found = rpcClient([{ id: "c1", name: "Twin Co" }]);
    expect(await supabaseCustomerSearch(found.client).findActiveByName("twin co")).toEqual({ id: "c1", name: "Twin Co" });
    expect(found.rpc).toHaveBeenCalledWith("find_customer_by_name", { p_name: "twin co" });
    expect(await supabaseCustomerSearch(rpcClient([]).client).findActiveByName("x")).toBeNull();
  });
});

describe("supabaseAgreementSearch", () => {
  const row = { id: "a1", number: "AG-1", status: "accepted", contract_status: "completed", site: "S", customer: "C", version_no: 2, annual_cents: 500, updated_at: "2026-12-10T00:00:00Z", term_end: "2027-01-31" };

  test("passes the filter, turns expiring into the 90-day window and names the stage", async () => {
    const { client, rpc } = rpcClient([row]);
    const page = await supabaseAgreementSearch(client).search({ query: "ag", status: "completed", siteId: "s1", expiring: true }, "2026-12-15", { limit: 10, offset: 0 });
    expect(rpc).toHaveBeenCalledWith("search_agreements", { p_query: "ag", p_status: "completed", p_site_id: "s1", p_expiring_from: "2026-12-15", p_expiring_to: "2027-03-15", p_limit: 11, p_offset: 0 });
    expect(page).toEqual({ hasMore: false, rows: [{ id: "a1", number: "AG-1", status: "accepted", stage: "completed", site: "S", customer: "C", versionNo: 2, annualCents: 500, updatedAt: "2026-12-10T00:00:00Z", termEnd: "2027-01-31" }] });
  });

  test("no filter sends nulls, and a version without lines keeps a null value", async () => {
    const { client, rpc } = rpcClient([{ ...row, status: "withdrawn", contract_status: null, annual_cents: null }]);
    const page = await supabaseAgreementSearch(client).search({ query: "" }, "2026-12-15", { limit: 5, offset: 5 });
    expect(rpc).toHaveBeenCalledWith("search_agreements", expect.objectContaining({ p_status: null, p_site_id: null, p_expiring_from: null, p_expiring_to: null, p_limit: 6, p_offset: 5 }));
    expect(page.rows[0]).toMatchObject({ stage: null, annualCents: null });
  });
});

describe("supabaseTechnicalReportSearch", () => {
  const report = (id: string, status = "sent") => ({ id, number: 7, version: 1, status, kind: "diagnostic", client_name: "Tidewater", site_address: null, work_date: "2026-12-11", author_name: "Elena", unit_count: 2 });

  /** A client whose search function serves `rows` in order, honouring limit and offset, and whose archive table holds `archived`. */
  function reportsClient(rows: ReturnType<typeof report>[], archived: string[] = []) {
    const rpc = vi.fn(async (_name: string, args: { p_status: string | null; p_limit: number; p_offset: number }) => ({
      data: rows.filter((row) => args.p_status === null || row.status === args.p_status).slice(args.p_offset, args.p_offset + Math.min(100, args.p_limit)),
      error: null,
    }));
    const limit = vi.fn(async () => ({ data: archived.map((id) => ({ report_id: id })), error: null }));
    const from = vi.fn(() => ({ select: () => ({ limit }) }));
    return { client: { rpc, from } as unknown as SupabaseClient<Database>, rpc, from };
  }

  test("drafts are filtered and paged in the database, and are never archived", async () => {
    const { client, rpc, from } = reportsClient([report("d1", "draft"), report("d2", "draft"), report("s1")]);
    const page = await supabaseTechnicalReportSearch(client).search({ query: "tr-0007", status: "draft", includeArchived: false }, { limit: 1, offset: 0 });
    expect(rpc).toHaveBeenCalledWith("search_technical_reports", { p_query: "tr-0007", p_status: "draft", p_limit: 2, p_offset: 0 });
    expect(from).not.toHaveBeenCalled();
    expect(page).toEqual({ hasMore: true, rows: [{ id: "d1", number: 7, version: 1, status: "draft", kind: "diagnostic", clientName: "Tidewater", siteAddress: null, workDate: "2026-12-11", authorName: "Elena", unitCount: 2, archived: false }] });
  });

  test("finished takes every status but draft, the older signing ones too, and pages exactly", async () => {
    const rows = [report("d1", "draft"), report("a", "sent"), report("b", "confirmed"), report("d2", "draft"), report("c", "awaiting_confirmation"), report("e", "signed_on_site")];
    const search = supabaseTechnicalReportSearch(reportsClient(rows).client);
    const first = await search.search({ query: "", status: "finished", includeArchived: false }, { limit: 2, offset: 0 });
    expect(first.rows.map((row) => row.id)).toEqual(["a", "b"]);
    expect(first.hasMore).toBe(true);
    const second = await search.search({ query: "", status: "finished", includeArchived: false }, { limit: 2, offset: 2 });
    expect(second).toMatchObject({ hasMore: false, rows: [{ id: "c" }, { id: "e" }] });
  });

  test("archived reports are left out unless asked for, and each row says whether it is archived", async () => {
    const rows = [report("a"), report("b"), report("d1", "draft"), report("c")];
    const hidden = await supabaseTechnicalReportSearch(reportsClient(rows, ["b"]).client).search({ query: "", includeArchived: false }, { limit: 10, offset: 0 });
    expect(hidden.rows.map((row) => [row.id, row.archived])).toEqual([["a", false], ["d1", false], ["c", false]]);
    const shown = reportsClient(rows, ["b"]);
    const all = await supabaseTechnicalReportSearch(shown.client).search({ query: "", includeArchived: true }, { limit: 10, offset: 0 });
    expect(all.rows.map((row) => [row.id, row.archived])).toEqual([["a", false], ["b", true], ["d1", false], ["c", false]]);
    // Nothing to leave out, so the database pages it directly.
    expect(shown.rpc).toHaveBeenCalledWith("search_technical_reports", { p_query: "", p_status: null, p_limit: 11, p_offset: 0 });
  });

  test("reads past the database function's 100-row batches", async () => {
    const rows = Array.from({ length: 250 }, (_, index) => report(`r${index}`, index % 2 === 0 ? "draft" : "sent"));
    const { client, rpc } = reportsClient(rows);
    const page = await supabaseTechnicalReportSearch(client).search({ query: "", status: "finished", includeArchived: false }, { limit: 25, offset: 100 });
    expect(page.rows.map((row) => row.id)).toEqual(Array.from({ length: 25 }, (_, index) => `r${2 * (100 + index) + 1}`));
    expect(page.hasMore).toBe(false);
    expect(rpc).toHaveBeenCalledTimes(3);
  });

  test("a database error throws", async () => {
    await expect(supabaseTechnicalReportSearch(rpcClient(null, { code: "XX000", message: "down" }).client).search({ query: "", status: "draft", includeArchived: false }, { limit: 2, offset: 0 })).rejects.toThrow("XX000");
  });
});
