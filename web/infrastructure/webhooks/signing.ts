import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/** A new signing secret for a company's webhook, shown to its owner once. */
export function newWebhookSecret(): string {
  return `whsec_${randomBytes(32).toString("base64url")}`;
}

/**
 * The signature of one message: HMAC-SHA256 of `<unix seconds>.<exact body>` with the company's secret, in hex. The header
 * is `t=<seconds>,v1=<hex>`, so a receiver can also refuse a message that is too old (a replay).
 */
export function signWebhook(secret: string, seconds: number, body: string): string {
  const digest = createHmac("sha256", secret).update(`${seconds}.${body}`, "utf8").digest("hex");
  return `t=${seconds},v1=${digest}`;
}

/** What a receiver does with the header: the reference check, used by the tests and shown in the settings page's notes. */
export function verifyWebhook(secret: string, header: string, body: string, nowSeconds: number, toleranceSeconds = 300): boolean {
  const match = /^t=(\d{1,12}),v1=([0-9a-f]{64})$/.exec(header);
  if (!match) return false;
  const seconds = Number(match[1]);
  if (Math.abs(nowSeconds - seconds) > toleranceSeconds) return false;
  const expected = Buffer.from(signWebhook(secret, seconds, body).split("v1=")[1] as string, "hex");
  return timingSafeEqual(expected, Buffer.from(match[2] as string, "hex"));
}

/** The headers of one message. */
export function webhookHeaders(secret: string, seconds: number, body: string, event: string, deliveryId: string): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "User-Agent": "ServicePacts-Webhook/1",
    "Service-Pacts-Event": event,
    "Service-Pacts-Delivery": deliveryId,
    "Service-Pacts-Signature": signWebhook(secret, seconds, body),
  };
}
