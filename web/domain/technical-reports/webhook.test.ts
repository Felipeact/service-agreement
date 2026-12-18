import { describe, expect, test } from "vitest";
import { WEBHOOK_EVENTS, isAcceptedStatus, reportMessage, webhookEventOf, isPrivateAddress, testMessage, validateWebhookUrl, webhookReportNumber, WEBHOOK_MAX_ATTEMPTS } from "./webhook";

describe("validateWebhookUrl", () => {
  test("accepts a public https address and keeps its path and query", () => {
    expect(validateWebhookUrl(" https://hooks.example.com/in?x=1#frag ")).toEqual({ ok: true, url: "https://hooks.example.com/in?x=1" });
    expect(validateWebhookUrl("https://hooks.example.com:443/in")).toMatchObject({ ok: true });
  });

  test.each([
    [42, "Enter the address"], ["", "Enter the address"], ["   ", "Enter the address"],
    ["hooks.example.com", "doesn't look like a web address"],
    ["http://hooks.example.com/in", "must start with https://"],
    ["ftp://hooks.example.com", "must start with https://"],
    ["https://user:pw@hooks.example.com/in", "user name or password"],
    ["https://hooks.example.com:8443/in", "standard HTTPS port"],
    ["https://127.0.0.1/in", "not an IP address"], ["https://10.0.0.5/in", "not an IP address"], ["https://[::1]/in", "not an IP address"],
    ["https://2130706433/in", "not an IP address"],
    ["https://localhost/in", "private network"], ["https://intranet/in", "private network"], ["https://db.internal/in", "private network"],
    ["https://printer.local/in", "private network"], ["https://nas.home.arpa/in", "private network"],
    ["https://hooks.example.com/in x", "spaces"],
    [`https://hooks.example.com/${"a".repeat(500)}`, "up to 500"],
  ])("refuses %j", (input, reason) => {
    const result = validateWebhookUrl(input);
    expect(result.ok).toBe(false);
    expect(result.ok === false && result.reason).toContain(reason);
  });
});

describe("isPrivateAddress", () => {
  test.each([
    "0.0.0.0", "10.1.2.3", "127.0.0.1", "169.254.169.254", "172.16.0.1", "172.31.255.255", "192.168.1.1", "100.64.0.1", "100.127.255.255",
    "224.0.0.1", "255.255.255.255", "198.18.0.1", "192.0.2.1", "198.51.100.7", "203.0.113.9",
    "::", "::1", "fc00::1", "fd12:3456::1", "fe80::1", "ff02::1", "2001:db8::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1", "::ffff:7f00:1", "::ffff:a9fe:a9fe",
    "not an address", "999.1.1.1", "1.2.3", "", "1.2.3.4.5",
  ])("%j is private", (ip) => expect(isPrivateAddress(ip)).toBe(true));

  test.each(["8.8.8.8", "1.1.1.1", "172.15.0.1", "172.32.0.1", "100.63.0.1", "100.128.0.1", "198.20.0.1", "93.184.216.34", "2606:4700:4700::1111", "2a00:1450:4001::200e", "::ffff:8.8.8.8"])(
    "%j is public", (ip) => expect(isPrivateAddress(ip)).toBe(false));
});

describe("messages", () => {
  const report = { id: "r1", number: 7, version: 2, status: "sent", finishedAt: "2026-12-12T10:00:00Z", confirmedAt: null };

  test("a report message carries the event, identifiers and the API address, and nothing about the client", () => {
    const message = reportMessage({ deliveryId: "d1", attempt: 3, event: "report.emailed", occurredAt: "2026-12-12T11:30:00Z", report, apiBase: "https://app.example.com/" });
    expect(message).toEqual({
      id: "d1", type: "report.emailed", attempt: 3,
      data: { reportId: "r1", reportNumber: "TR-0007", version: 2, status: "sent", occurredAt: "2026-12-12T11:30:00Z", finishedAt: "2026-12-12T10:00:00Z", confirmedAt: null, readUrl: "https://app.example.com/api/v1/technical-reports/r1" },
    });
    expect(Object.keys(message.data).sort()).toEqual(["confirmedAt", "finishedAt", "occurredAt", "readUrl", "reportId", "reportNumber", "status", "version"]);
  });

  test("SP-28: the events are finished, emailed and the old confirmed; anything unknown reads as confirmed", () => {
    expect([...WEBHOOK_EVENTS]).toEqual(["report.finished", "report.emailed", "report.confirmed"]);
    for (const event of WEBHOOK_EVENTS) expect(webhookEventOf(event)).toBe(event);
    expect(webhookEventOf(undefined)).toBe("report.confirmed");
    expect(webhookEventOf("report.deleted")).toBe("report.confirmed");
  });

  test("the test message says it is a test", () => {
    expect(testMessage().type).toBe("webhook.test");
    expect(JSON.stringify(testMessage())).toContain("It is not about a report");
  });

  test("numbers, accepted statuses and the number of tries", () => {
    expect(webhookReportNumber(12)).toBe("TR-0012");
    expect([200, 204, 299].every(isAcceptedStatus)).toBe(true);
    expect([199, 300, 301, 404, 500].some(isAcceptedStatus)).toBe(false);
    expect(WEBHOOK_MAX_ATTEMPTS).toBe(6);
  });
});
