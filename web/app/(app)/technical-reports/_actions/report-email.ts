import type { EmailMessage } from "@/application/ports";

const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const day = new Intl.DateTimeFormat("en-CA", { dateStyle: "long", timeZone: "UTC" });

type Input = {
  company: string;
  reportNumber: string;
  clientName: string;
  technician: string;
  workDate: string;
  summary: string;
  to: string[];
  replyTo?: string;
  pdf: { name: string; bytes: Uint8Array };
  idempotencyKey: string;
};

/** The email that delivers a sent field report (SP-13): a short note and the report as a PDF attachment. No link, nothing to confirm. */
export function reportEmail(input: Input): EmailMessage {
  const when = day.format(new Date(`${input.workDate}T00:00:00Z`));
  const subject = `${input.company}: job report ${input.reportNumber} (${when})`;
  const text = [
    `Hello ${input.clientName},`,
    "",
    `Attached is the job report for the work ${input.technician} from ${input.company} did on ${when} (report ${input.reportNumber}).`,
    ...(input.summary ? ["", input.summary] : []),
    "",
    "Reply to this email if you have any questions.",
  ].join("\n");
  const html = [
    `<p>Hello ${escapeHtml(input.clientName)},</p>`,
    `<p>Attached is the job report for the work ${escapeHtml(input.technician)} from ${escapeHtml(input.company)} did on ${escapeHtml(when)} (report ${escapeHtml(input.reportNumber)}).</p>`,
    ...(input.summary ? [`<p>${escapeHtml(input.summary)}</p>`] : []),
    "<p>Reply to this email if you have any questions.</p>",
  ].join("");
  return {
    to: input.to,
    fromName: input.company,
    replyTo: input.replyTo,
    subject,
    html,
    text,
    idempotencyKey: input.idempotencyKey,
    attachments: [{ filename: input.pdf.name, contentBase64: Buffer.from(input.pdf.bytes).toString("base64") }],
  };
}
