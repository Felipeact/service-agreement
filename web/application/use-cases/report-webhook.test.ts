import { describe, expect, test, vi } from "vitest";
import type { ReportWebhookCallbacks, ReportWebhookStore, WebhookClaim, WebhookSender } from "@/application/ports";
import { describeSendFailure, makeConfigureReportWebhook, makeDeliverReportWebhook } from "./report-webhook";

const signing = { nowSeconds: () => 1_700_000_000, newSecret: () => "whsec_new", headers: (secret: string, seconds: number, _body: string, event: string, id: string) => ({ "X-Test": `${secret}|${seconds}|${event}|${id}` }) };
const tokens = { seal: (value: string) => `sealed(${value})`, unseal: (value: string) => value.replace(/^sealed\((.*)\)$/, "$1") };

function store(overrides: Partial<ReportWebhookStore> = {}): ReportWebhookStore {
  return { state: vi.fn(async () => ({ url: null, deliveries: [] })), save: vi.fn(async () => ({ ok: true as const })), clear: vi.fn(async () => ({ ok: true as const })), ...overrides };
}
const accepting = (): WebhookSender => ({ post: vi.fn(async () => ({ ok: true as const, status: 204 })) });

describe("configure the webhook", () => {
  test("tests the address with the new secret, then seals and saves it and shows the secret once", async () => {
    const s = store();
    const sender = accepting();
    const result = await makeConfigureReportWebhook({ store: s, sender, tokens, signing })(" https://hooks.example.com/in ");
    expect(result).toEqual({ success: true, url: "https://hooks.example.com/in", secret: "whsec_new" });
    expect(sender.post).toHaveBeenCalledWith(expect.objectContaining({ url: "https://hooks.example.com/in", headers: { "X-Test": "whsec_new|1700000000|webhook.test|test" } }));
    expect(JSON.parse((vi.mocked(sender.post).mock.calls[0]![0] as { body: string }).body).type).toBe("webhook.test");
    expect(s.save).toHaveBeenCalledWith("https://hooks.example.com/in", "sealed(whsec_new)");
  });

  test("refuses a bad address without calling anyone", async () => {
    const s = store();
    const sender = accepting();
    const result = await makeConfigureReportWebhook({ store: s, sender, tokens, signing })("http://10.0.0.1/in");
    expect(result.success).toBe(false);
    expect(sender.post).not.toHaveBeenCalled();
    expect(s.save).not.toHaveBeenCalled();
  });

  test("a person who may not see the webhook is refused before any message is sent", async () => {
    const sender = accepting();
    const result = await makeConfigureReportWebhook({ store: store({ state: async () => null }), sender, tokens, signing })("https://hooks.example.com/in");
    expect(result).toEqual({ success: false, message: "Only an owner or admin can change the webhook." });
    expect(sender.post).not.toHaveBeenCalled();
  });

  test("saves nothing when the test message fails, and says why", async () => {
    for (const sent of [{ ok: false as const, status: null, error: "The receiver could not be reached." }, { ok: true as const, status: 500 }, { ok: true as const, status: 302 }]) {
      const s = store();
      const result = await makeConfigureReportWebhook({ store: s, sender: { post: async () => sent }, tokens, signing })("https://hooks.example.com/in");
      expect(result.success).toBe(false);
      expect(result.success === false && result.message).toContain("Nothing was saved.");
      expect(s.save).not.toHaveBeenCalled();
    }
  });

  test("a store that refuses is reported, and the secret is not returned", async () => {
    const result = await makeConfigureReportWebhook({ store: store({ save: async () => ({ ok: false, reason: "unavailable" }) }), sender: accepting(), tokens, signing })("https://hooks.example.com/in");
    expect(result.success).toBe(false);
    expect(JSON.stringify(result)).not.toContain("whsec_new");
  });

  test("without a sealing key nothing is saved", async () => {
    const s = store();
    const result = await makeConfigureReportWebhook({ store: s, sender: accepting(), tokens: { seal: () => { throw new Error("no key"); } }, signing })("https://hooks.example.com/in");
    expect(result.success).toBe(false);
    expect(s.save).not.toHaveBeenCalled();
  });

  test("describes failures in plain words", () => {
    expect(describeSendFailure({ ok: true, status: 500 })).toContain("500");
    expect(describeSendFailure({ ok: false, error: "The receiver took too long to answer." })).toBe("The receiver took too long to answer.");
  });
});

const CALL = { body: '{"deliveryId":"d1"}', timestamp: "1700000000", signature: "sha256=" + "0".repeat(64) };
const SEND: WebhookClaim = { state: "send", deliveryId: "d1", url: "https://hooks.example.com/in", secretSealed: "sealed(whsec_company)", attempt: 2, event: "report.finished", occurredAt: "2026-12-12T10:00:00Z", report: { id: "r1", number: 7, version: 1, status: "sent", finishedAt: "2026-12-12T10:00:00Z", confirmedAt: null } };

function callbacks(claim: WebhookClaim, outcome: "queued" | "delivered" | "failed" = "delivered"): ReportWebhookCallbacks {
  return { claim: vi.fn(async () => ({ ok: true as const, claim })), complete: vi.fn(async () => ({ ok: true as const, outcome, attempts: 2 })) };
}
const deliverer = (cb: ReportWebhookCallbacks, sender: WebhookSender) => makeDeliverReportWebhook({ callbacks: cb, sender, tokens, signing, apiBase: "https://app.example.com" });

describe("deliver a report webhook", () => {
  test("sends the signed message with the company's own secret and records the success", async () => {
    const cb = callbacks(SEND);
    const sender = accepting();
    expect(await deliverer(cb, sender)(CALL)).toEqual({ ok: true, outcome: "delivered" });
    const sent = vi.mocked(sender.post).mock.calls[0]![0];
    expect(sent.url).toBe("https://hooks.example.com/in");
    expect(sent.headers).toEqual({ "X-Test": "whsec_company|1700000000|report.finished|d1" });
    expect(JSON.parse(sent.body)).toEqual({ id: "d1", type: "report.finished", attempt: 2, data: { reportId: "r1", reportNumber: "TR-0007", version: 1, status: "sent", occurredAt: "2026-12-12T10:00:00Z", finishedAt: "2026-12-12T10:00:00Z", confirmedAt: null, readUrl: "https://app.example.com/api/v1/technical-reports/r1" } });
    expect(cb.complete).toHaveBeenCalledWith(CALL, { ok: true, httpStatus: 204, error: null });
  });

  test("SP-28: each event is sent under its own name, in the body and the signed header", async () => {
    for (const event of ["report.emailed", "report.confirmed"] as const) {
      const sender = accepting();
      await deliverer(callbacks({ ...SEND, event }), sender)(CALL);
      const sent = vi.mocked(sender.post).mock.calls[0]![0];
      expect(JSON.parse(sent.body).type).toBe(event);
      expect(sent.headers["X-Test"]).toContain(`|${event}|`);
    }
  });

  test("a failed try is recorded and asks n8n to try again while tries remain", async () => {
    const cb = callbacks(SEND, "queued");
    const result = await deliverer(cb, { post: async () => ({ ok: true, status: 503 }) })(CALL);
    expect(result).toEqual({ ok: false, code: "retry" });
    expect(cb.complete).toHaveBeenCalledWith(CALL, { ok: false, httpStatus: 503, error: "The receiver answered 503." });
  });

  test("the final failure is answered as done, so n8n stops", async () => {
    const result = await deliverer(callbacks(SEND, "failed"), { post: async () => ({ ok: false, status: null, error: "The receiver could not be reached." }) })(CALL);
    expect(result).toEqual({ ok: true, outcome: "failed" });
  });

  test("a delivery that is already finished, or whose address was removed, sends nothing", async () => {
    for (const claim of [{ state: "done", outcome: "delivered" } as const, { state: "removed" } as const]) {
      const sender = accepting();
      const result = await deliverer(callbacks(claim), sender)(CALL);
      expect(result.ok).toBe(true);
      expect(sender.post).not.toHaveBeenCalled();
    }
  });

  test("a refused call passes its code on and sends nothing", async () => {
    const sender = accepting();
    const cb: ReportWebhookCallbacks = { claim: async () => ({ ok: false, code: "unauthorized" }), complete: vi.fn() };
    expect(await deliverer(cb, sender)(CALL)).toEqual({ ok: false, code: "unauthorized" });
    expect(sender.post).not.toHaveBeenCalled();
    expect(cb.complete).not.toHaveBeenCalled();
  });

  test("a secret that cannot be opened sends nothing and is recorded as a failure", async () => {
    const cb = callbacks(SEND, "queued");
    const sender = accepting();
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const result = await makeDeliverReportWebhook({ callbacks: cb, sender, tokens: { unseal: () => { throw new Error("bad key"); } }, signing, apiBase: "https://app.example.com" })(CALL);
    expect(result).toEqual({ ok: false, code: "retry" });
    expect(sender.post).not.toHaveBeenCalled();
    expect(cb.complete).toHaveBeenCalledWith(CALL, expect.objectContaining({ ok: false, error: expect.stringContaining("Save the address again") }));
    log.mockRestore();
  });
});
