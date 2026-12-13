import { describe, expect, test } from "vitest";
import { newWebhookSecret, signWebhook, verifyWebhook, webhookHeaders } from "./signing";

const SECRET = "whsec_test";
const BODY = '{"id":"d1","type":"report.confirmed"}';

describe("webhook signing", () => {
  test("a new secret is long, random and recognisable", () => {
    const a = newWebhookSecret();
    expect(a).toMatch(/^whsec_[A-Za-z0-9_-]{43}$/);
    expect(newWebhookSecret()).not.toBe(a);
  });

  test("the header is t=<seconds>,v1=<hex>, and the same input gives the same signature", () => {
    const header = signWebhook(SECRET, 1_700_000_000, BODY);
    expect(header).toMatch(/^t=1700000000,v1=[0-9a-f]{64}$/);
    expect(signWebhook(SECRET, 1_700_000_000, BODY)).toBe(header);
    expect(signWebhook(SECRET, 1_700_000_001, BODY)).not.toBe(header);
  });

  test("a receiver accepts the right body, secret and time, and nothing else", () => {
    const header = signWebhook(SECRET, 1_700_000_000, BODY);
    expect(verifyWebhook(SECRET, header, BODY, 1_700_000_100)).toBe(true);
    expect(verifyWebhook(SECRET, header, BODY + " ", 1_700_000_100)).toBe(false);
    expect(verifyWebhook("whsec_other", header, BODY, 1_700_000_100)).toBe(false);
    expect(verifyWebhook(SECRET, header, BODY, 1_700_000_400)).toBe(false);
    expect(verifyWebhook(SECRET, "garbage", BODY, 1_700_000_000)).toBe(false);
  });

  test("the headers carry the event, the delivery and the signature", () => {
    const headers = webhookHeaders(SECRET, 1_700_000_000, BODY, "report.confirmed", "d1");
    expect(headers["Service-Pacts-Event"]).toBe("report.confirmed");
    expect(headers["Service-Pacts-Delivery"]).toBe("d1");
    expect(headers["Service-Pacts-Signature"]).toBe(signWebhook(SECRET, 1_700_000_000, BODY));
    expect(headers["Content-Type"]).toBe("application/json");
  });
});
