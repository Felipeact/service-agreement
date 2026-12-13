import { NextRequest } from "next/server";
import { beforeEach, describe, expect, test, vi } from "vitest";

const deliver = vi.fn();
vi.mock("@/composition", () => ({ getReportWebhookContainer: async () => ({ deliver }) }));
const { POST } = await import("./route");

const HEADERS = { "x-sa-timestamp": "1700000000", "x-sa-signature": "sha256=" + "a".repeat(64) };
const call = (headers: Record<string, string | undefined> = HEADERS, body = '{"deliveryId":"d1"}') =>
  POST(new NextRequest("https://app.example.com/api/automation/report-webhook", { method: "POST", headers: headers as Record<string, string>, body }));

beforeEach(() => vi.clearAllMocks());

describe("POST /api/automation/report-webhook", () => {
  test("passes the raw body and headers on, and answers the outcome", async () => {
    deliver.mockResolvedValueOnce({ ok: true, outcome: "delivered" });
    const response = await call();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ outcome: "delivered" });
    expect(deliver).toHaveBeenCalledWith({ body: '{"deliveryId":"d1"}', timestamp: "1700000000", signature: HEADERS["x-sa-signature"] });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  test.each([
    ["unauthorized", 401], ["malformed", 400], ["not_found", 404], ["retry", 502], ["unavailable", 503],
  ])("a %s result is a %i", async (code, status) => {
    deliver.mockResolvedValueOnce({ ok: false, code });
    expect((await call()).status).toBe(status);
  });

  test("headers of the wrong shape never reach the database", async () => {
    for (const headers of [{}, { "x-sa-timestamp": "abc", "x-sa-signature": HEADERS["x-sa-signature"] }, { "x-sa-timestamp": "1700000000", "x-sa-signature": "nope" }]) {
      expect((await call(headers)).status).toBe(401);
    }
    expect(deliver).not.toHaveBeenCalled();
  });

  test("an unexpected failure is a 503, not a leak", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    deliver.mockRejectedValueOnce(new Error("secret detail"));
    const response = await call();
    expect(response.status).toBe(503);
    expect(JSON.stringify(await response.json())).not.toContain("secret detail");
    log.mockRestore();
  });
});
