import type { EmailMessage } from "@/application/ports";

const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const day = new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeZone: "UTC" });

type Input = {
  company: string;
  reportNumber: string;
  clientName: string;
  technician: string;
  to: string;
  replyTo?: string;
  url: string;
  expiresAt: Date;
  idempotencyKey: string;
};

/** The email that asks a client to read and confirm a service report. One link, no attachment, nothing about money. */
export function confirmLinkEmail(input: Input): EmailMessage {
  const expires = day.format(input.expiresAt);
  const subject = `${input.company}: please confirm service report ${input.reportNumber}`;
  const text = [
    `Hello ${input.clientName},`,
    "",
    `${input.technician} from ${input.company} wrote up the work done for you (report ${input.reportNumber}).`,
    "Please read it and confirm that it matches what was done:",
    input.url,
    "",
    `The link works once and expires on ${expires}.`,
  ].join("\n");
  const html = [
    `<p>Hello ${escapeHtml(input.clientName)},</p>`,
    `<p>${escapeHtml(input.technician)} from ${escapeHtml(input.company)} wrote up the work done for you (report ${escapeHtml(input.reportNumber)}). Please read it and confirm that it matches what was done.</p>`,
    `<p><a href="${escapeHtml(input.url)}">Read and confirm the report</a></p>`,
    `<p>The link works once and expires on ${escapeHtml(expires)}.</p>`,
  ].join("");
  return { to: [input.to], fromName: input.company, replyTo: input.replyTo, subject, html, text, idempotencyKey: input.idempotencyKey };
}
