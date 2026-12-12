import { describe, expect, test } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseTechnicalReportRetention } from "./technical-report-retention";

const client = (result: { data?: unknown; error?: { code?: string; message: string; hint?: string } | null }) => ({ rpc: async () => ({ data: null, error: null, ...result }) }) as unknown as SupabaseClient;

describe("supabaseTechnicalReportRetention", () => {
  test("maps the due reports", async () => {
    const rows = [{ report_id: "r1", number: 7, version: 2, client_name: "Tidewater", sent_at: "2018-01-02T00:00:00Z" }];
    expect(await supabaseTechnicalReportRetention(client({ data: rows })).due()).toEqual([{ id: "r1", number: 7, version: 2, clientName: "Tidewater", sentAt: "2018-01-02T00:00:00Z" }]);
    expect(await supabaseTechnicalReportRetention(client({ data: null })).due()).toEqual([]);
  });

  test("reads a database failure of the list as an error, not as an empty list", async () => {
    await expect(supabaseTechnicalReportRetention(client({ error: { code: "XX000", message: "down" } })).due()).rejects.toThrow("down");
  });

  test("maps each refusal of a redaction", async () => {
    const reason = async (error: { code?: string; message: string; hint?: string } | null) => (await supabaseTechnicalReportRetention(client({ error })).redact("r1", "why")).ok === true ? "ok" : (await supabaseTechnicalReportRetention(client({ error })).redact("r1", "why") as { reason: string }).reason;
    expect(await reason(null)).toBe("ok");
    expect(await reason({ code: "55000", message: "x", hint: "already_redacted" })).toBe("already");
    expect(await reason({ code: "22023", message: "x", hint: "reason_required" })).toBe("reason");
    expect(await reason({ code: "55000", message: "x", hint: "still_draft" })).toBe("invalid");
    expect(await reason({ code: "P0002", message: "x" })).toBe("not_found");
    expect(await reason({ code: "42501", message: "x" })).toBe("forbidden");
  });
});

describe("retention years", () => {
  const withRows = (rows: unknown, error: { code?: string; message: string } | null = null) => {
    const q: Record<string, unknown> = {};
    for (const name of ["select", "update", "eq"]) q[name] = () => q;
    q.maybeSingle = async () => ({ data: Array.isArray(rows) ? rows[0] ?? null : rows, error });
    q.then = (resolve: (value: unknown) => unknown) => Promise.resolve({ data: rows, error }).then(resolve);
    return { from: () => q } as unknown as SupabaseClient;
  };

  test("reads the company's period, or 7 when it never set one", async () => {
    expect(await supabaseTechnicalReportRetention(withRows({ report_retention_years: 10 })).years("o1")).toBe(10);
    expect(await supabaseTechnicalReportRetention(withRows(null)).years("o1")).toBe(7);
  });

  test("saves it, and reads no changed row as a refusal by row-level security", async () => {
    expect(await supabaseTechnicalReportRetention(withRows([{ org_id: "o1" }])).setYears("o1", 10)).toEqual({ ok: true });
    expect(await supabaseTechnicalReportRetention(withRows([])).setYears("o1", 10)).toEqual({ ok: false, reason: "forbidden" });
    expect(await supabaseTechnicalReportRetention(withRows(null, { code: "23514", message: "range" })).setYears("o1", 99)).toEqual({ ok: false, reason: "invalid" });
  });
});
