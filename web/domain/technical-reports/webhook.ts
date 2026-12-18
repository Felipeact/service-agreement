/**
 * The report webhook: where a company's report messages may go, and what a message holds. Pure: no network, no
 * clock, no randomness. Signing and sending live in infrastructure.
 */

/** A message is tried this many times in all. The database uses the same number for its final failure. */
export const WEBHOOK_MAX_ATTEMPTS = 6;
/**
 * What a message can be about (SP-28): a report finished (leaves draft), emailed to the client by the office, or confirmed by the
 * client through the old confirmation link. Each report sends each event at most once.
 */
export const WEBHOOK_EVENTS = ["report.finished", "report.emailed", "report.confirmed"] as const;
export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];
export const WEBHOOK_TEST_EVENT = "webhook.test";

/** Reads an event name from storage; anything unknown is the oldest event, `report.confirmed`, the only one before SP-28. */
export function webhookEventOf(value: unknown): WebhookEvent {
  return WEBHOOK_EVENTS.includes(value as WebhookEvent) ? (value as WebhookEvent) : "report.confirmed";
}

/** The event in words, for the webhook page. */
export const WEBHOOK_EVENT_LABEL: Record<WebhookEvent, string> = {
  "report.finished": "Finished",
  "report.emailed": "Emailed",
  "report.confirmed": "Confirmed",
};

const URL_MAX = 500;
const BLOCKED_SUFFIXES = [".local", ".localhost", ".internal", ".lan", ".home", ".corp", ".intranet", ".home.arpa"];

/** The reason an address is refused, in words for the person who typed it. */
export type WebhookUrlResult = { ok: true; url: string } | { ok: false; reason: string };

/**
 * An address a company can receive messages at. HTTPS only, on the standard port, a real public-looking name (never an IP
 * address, `localhost`, a one-word host or an internal suffix), no sign-in details in it. The sender checks again what the
 * name resolves to, because a name can point anywhere; this stops the obvious cases early and with a clear message.
 */
export function validateWebhookUrl(input: unknown): WebhookUrlResult {
  if (typeof input !== "string") return { ok: false, reason: "Enter the address that should receive the messages." };
  const text = input.trim();
  if (text === "") return { ok: false, reason: "Enter the address that should receive the messages." };
  if (text.length > URL_MAX) return { ok: false, reason: `The address can be up to ${URL_MAX} characters.` };
  if (/\s/.test(text)) return { ok: false, reason: "The address can't contain spaces." };
  let parsed: URL;
  try {
    parsed = new URL(text);
  } catch {
    return { ok: false, reason: "That doesn't look like a web address. Start it with https://." };
  }
  if (parsed.protocol !== "https:") return { ok: false, reason: "The address must start with https://." };
  if (parsed.username !== "" || parsed.password !== "") return { ok: false, reason: "The address can't contain a user name or password." };
  if (parsed.port !== "" && parsed.port !== "443") return { ok: false, reason: "Use the standard HTTPS port (leave the port out)." };
  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (host.startsWith("[") || /^[0-9.]+$/.test(host)) return { ok: false, reason: "Use a web address with a name, not an IP address." };
  if (!host.includes(".") || host === "localhost" || BLOCKED_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
    return { ok: false, reason: "That address is on a private network. Use a public address." };
  }
  // The address as stored: no fragment, since it is never sent to the receiver.
  parsed.hash = "";
  return { ok: true, url: parsed.toString() };
}

function v4Octets(ip: string): number[] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const octets = parts.map((part) => (/^\d{1,3}$/.test(part) ? Number(part) : NaN));
  return octets.every((octet) => octet >= 0 && octet <= 255) ? octets : null;
}

/**
 * True for an address a company's server must never be made to call: loopback, private, link-local (the cloud metadata
 * address lives there), shared (carrier-grade NAT), documentation, multicast and reserved ranges, for IPv4 and IPv6, and
 * IPv6 forms that wrap an IPv4 address. Anything that is not a valid address counts as private (fail closed).
 */
export function isPrivateAddress(ip: string): boolean {
  const text = ip.trim().toLowerCase();
  const v4 = v4Octets(text);
  if (v4) {
    const [a, b] = v4 as [number, number, number, number];
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) ||
      (a === 198 && b === 51) ||
      (a === 203 && b === 0)
    );
  }
  if (!text.includes(":") || !/^[0-9a-f:.]+$/.test(text)) return true;
  const wrapped = /^(?:::ffff:|::|64:ff9b::)(\d{1,3}(?:\.\d{1,3}){3})$/.exec(text);
  if (wrapped) return isPrivateAddress(wrapped[1] as string);
  const hex = /^(?:::ffff:|64:ff9b::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(text);
  if (hex) {
    const high = parseInt(hex[1] as string, 16);
    const low = parseInt(hex[2] as string, 16);
    return isPrivateAddress(`${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`);
  }
  if (text === "::" || text === "::1") return true;
  const first = parseInt((text.split(":")[0] || "0"), 16);
  // fc00::/7 unique local, fe80::/10 link-local, ff00::/8 multicast, 2001:db8::/32 documentation.
  return (first & 0xfe00) === 0xfc00 || (first & 0xffc0) === 0xfe80 || (first & 0xff00) === 0xff00 || text.startsWith("2001:db8:") || text.startsWith("2001:0db8:");
}

/** The report a message is about. Identifiers and times only: no client or site details. */
export type WebhookReport = { id: string; number: number; version: number; status: string; finishedAt: string | null; confirmedAt: string | null };

/** What the receiver gets: the event, when it happened, the report's identifiers and the link to read it. */
export type WebhookReportData = {
  reportId: string;
  reportNumber: string;
  version: number;
  status: string;
  occurredAt: string;
  finishedAt: string | null;
  confirmedAt: string | null;
  readUrl: string;
};

export type WebhookMessage = {
  id: string;
  type: WebhookEvent | typeof WEBHOOK_TEST_EVENT;
  attempt: number;
  data: WebhookReportData | { note: string };
};

/** `TR-0007`, the number a company sees on a report. */
export function webhookReportNumber(number: number): string {
  return `TR-${String(number).padStart(4, "0")}`;
}

/**
 * The message for one event on one report. `occurredAt` is when the event happened (when the delivery was queued); `readUrl` is the
 * API address the receiver reads the whole report from, with its own API key.
 */
export function reportMessage(input: { deliveryId: string; attempt: number; event: WebhookEvent; occurredAt: string; report: WebhookReport; apiBase: string }): WebhookMessage {
  const { report } = input;
  return {
    id: input.deliveryId,
    type: input.event,
    attempt: input.attempt,
    data: {
      reportId: report.id,
      reportNumber: webhookReportNumber(report.number),
      version: report.version,
      status: report.status,
      occurredAt: input.occurredAt,
      finishedAt: report.finishedAt,
      confirmedAt: report.confirmedAt,
      readUrl: `${input.apiBase.replace(/\/+$/, "")}/api/v1/technical-reports/${report.id}`,
    },
  };
}

/** What is sent to the address when it is saved, so a wrong address is found at once and not on the first real report. */
export function testMessage(): WebhookMessage {
  return { id: "test", type: WEBHOOK_TEST_EVENT, attempt: 1, data: { note: "This is a test message from Service Pacts. It is not about a report." } };
}

/** Whether a result status counts as accepted: any 2xx. */
export function isAcceptedStatus(status: number): boolean {
  return status >= 200 && status <= 299;
}
