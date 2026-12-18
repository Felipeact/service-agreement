import { describe, expect, test, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseReportWebhookCallbacks, supabaseReportWebhookStore } from "./report-webhooks";

type Reply = { data?: unknown; error?: { code: string; message: string } | null };
const client = (reply: Reply) => {
  const rpc = vi.fn(async () => ({ data: reply.data ?? null, error: reply.error ?? null }));
  return { rpc, supabase: { rpc } as unknown as SupabaseClient };
};
const CALL = { body: '{"deliveryId":"d1"}', timestamp: "1700000000", signature: "sha256=" + "0".repeat(64) };

describe("supabaseReportWebhookStore", () => {
  test("reads the address and the deliveries", async () => {
    const { supabase } = client({ data: { url: "https://h.example.com/in", deliveries: [{ id: "d1", reportId: "r1", event: "report.emailed", number: 3, version: 1, outcome: "delivered", attempts: 1, httpStatus: 204, error: null, createdAt: "2026-12-12T10:00:00Z", finishedAt: "2026-12-12T10:00:02Z" }, { nonsense: true }] } });
    const state = await supabaseReportWebhookStore(supabase).state();
    expect(state?.url).toBe("https://h.example.com/in");
    expect(state?.deliveries).toEqual([{ id: "d1", reportId: "r1", event: "report.emailed", number: 3, version: 1, outcome: "delivered", attempts: 1, httpStatus: 204, error: null, createdAt: "2026-12-12T10:00:00Z", finishedAt: "2026-12-12T10:00:02Z" }]);
  });

  test("a refusal reads as no access and any other failure throws", async () => {
    expect(await supabaseReportWebhookStore(client({ error: { code: "42501", message: "x" } }).supabase).state()).toBeNull();
    await expect(supabaseReportWebhookStore(client({ error: { code: "XX000", message: "x" } }).supabase).state()).rejects.toThrow("XX000");
  });

  test("saves and clears, and tells a refusal from a bad address", async () => {
    const saved = client({});
    expect(await supabaseReportWebhookStore(saved.supabase).save("https://h.example.com/in", "v1.x")).toEqual({ ok: true });
    expect(saved.rpc).toHaveBeenCalledWith("set_report_webhook", { p_url: "https://h.example.com/in", p_secret_sealed: "v1.x" });
    expect(await supabaseReportWebhookStore(client({ error: { code: "42501", message: "x" } }).supabase).save("u", "s")).toEqual({ ok: false, reason: "forbidden" });
    expect(await supabaseReportWebhookStore(client({ error: { code: "23514", message: "x" } }).supabase).save("u", "s")).toEqual({ ok: false, reason: "invalid" });
    expect(await supabaseReportWebhookStore(client({}).supabase).clear()).toEqual({ ok: true });
  });
});

describe("supabaseReportWebhookCallbacks", () => {
  test("passes the signed call as it came and reads a send claim", async () => {
    const { rpc, supabase } = client({ data: { state: "send", deliveryId: "d1", url: "https://h.example.com/in", secretSealed: "v1.x", attempt: 2, event: "report.finished", occurredAt: "2026-12-12T10:00:01Z", report: { id: "r1", number: 7, version: 1, status: "sent", finishedAt: "2026-12-12T10:00:00Z", confirmedAt: null } } });
    const result = await supabaseReportWebhookCallbacks(supabase).claim(CALL);
    expect(rpc).toHaveBeenCalledWith("report_webhook_claim", { p_body: CALL.body, p_timestamp: CALL.timestamp, p_signature: CALL.signature });
    expect(result).toEqual({ ok: true, claim: { state: "send", deliveryId: "d1", url: "https://h.example.com/in", secretSealed: "v1.x", attempt: 2, event: "report.finished", occurredAt: "2026-12-12T10:00:01Z", report: { id: "r1", number: 7, version: 1, status: "sent", finishedAt: "2026-12-12T10:00:00Z", confirmedAt: null } } });
  });

  test("a claim from before migration 20261218100000 has no event and reads as a confirmation", async () => {
    const { supabase } = client({ data: { state: "send", deliveryId: "d1", url: "https://h.example.com/in", secretSealed: "v1.x", attempt: 1, report: { id: "r1", number: 7, version: 1, status: "confirmed", confirmedAt: "2026-12-12T10:00:00Z" } } });
    const result = await supabaseReportWebhookCallbacks(supabase).claim(CALL);
    expect(result).toEqual({ ok: true, claim: expect.objectContaining({ event: "report.confirmed", occurredAt: "2026-12-12T10:00:00Z", report: { id: "r1", number: 7, version: 1, status: "confirmed", finishedAt: null, confirmedAt: "2026-12-12T10:00:00Z" } }) });
  });

  test("reads done and removed claims", async () => {
    expect(await supabaseReportWebhookCallbacks(client({ data: { state: "done", outcome: "failed" } }).supabase).claim(CALL)).toEqual({ ok: true, claim: { state: "done", outcome: "failed" } });
    expect(await supabaseReportWebhookCallbacks(client({ data: { state: "removed" } }).supabase).claim(CALL)).toEqual({ ok: true, claim: { state: "removed" } });
  });

  test("maps the three refusals and throws on anything else, including an answer it does not understand", async () => {
    for (const [code, expected] of [["42501", "unauthorized"], ["22023", "malformed"], ["P0002", "not_found"]] as const) {
      expect(await supabaseReportWebhookCallbacks(client({ error: { code, message: "x" } }).supabase).claim(CALL)).toEqual({ ok: false, code: expected });
    }
    await expect(supabaseReportWebhookCallbacks(client({ error: { code: "XX000", message: "x" } }).supabase).claim(CALL)).rejects.toThrow();
    await expect(supabaseReportWebhookCallbacks(client({ data: { state: "send" } }).supabase).claim(CALL)).rejects.toThrow("unexpected");
  });

  test("sends the result and reads the outcome", async () => {
    const { rpc, supabase } = client({ data: { outcome: "queued", attempts: 2 } });
    expect(await supabaseReportWebhookCallbacks(supabase).complete(CALL, { ok: false, httpStatus: 503, error: "x" })).toEqual({ ok: true, outcome: "queued", attempts: 2 });
    expect(rpc).toHaveBeenCalledWith("report_webhook_complete", { p_body: CALL.body, p_timestamp: CALL.timestamp, p_signature: CALL.signature, p_result: { ok: false, httpStatus: 503, error: "x" } });
    expect(await supabaseReportWebhookCallbacks(client({ error: { code: "42501", message: "x" } }).supabase).complete(CALL, { ok: true, httpStatus: 200, error: null })).toEqual({ ok: false, code: "unauthorized" });
  });
});
