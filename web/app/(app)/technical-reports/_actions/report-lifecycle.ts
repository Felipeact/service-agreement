"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContainer } from "@/composition";
import { deliverConfirmLink, type DeliverResult } from "./deliver-link";
import { LIMITS, MAX_REPORT_RECIPIENTS, TECHNICAL_REPORTS_MODULE, canReport, formatReportNumber, hasModule, parseRecipients, readyToSend } from "@/domain/technical-reports";
import { reportEmail } from "./report-email";

/** What the screens get back: a typed result, never a thrown error. */
export type LifecycleState = { success: true; id: string; message: string } | { success: false; message: string };

const NOT_READY: Record<string, string> = {
  description_missing: "Describe the work first.",
  units_missing: "Add the units you worked on.",
  unanswered_items: "Some checklist items are still unanswered.",
  client_email_missing: "Add the client's email to send a confirmation link.",
  signoff_name_missing: "Enter the name of the person who signed.",
  bad_mode: "Choose how the client confirms.",
};

const DELIVERY_MESSAGES: Record<DeliverResult, string> = {
  sent: "Report sent. The client has an email with the link to confirm it.",
  no_email: "Report sent, but the client has no email address.",
  link_failed: "Report sent, but the confirmation link could not be made. Send the link again from the report.",
  email_failed: "Report sent, but the email could not be delivered. Send the link again from the report.",
};

const idSchema = z.string().uuid();
const sendSchema = z.object({ recipients: z.string().max(254 * MAX_REPORT_RECIPIENTS + 50) });

async function moduleMember() {
  const container = await getContainer();
  const member = await container.currentMember();
  if (member.status !== "member") return null;
  const modules = await container.reportModules().catch(() => []);
  return hasModule(modules, TECHNICAL_REPORTS_MODULE) ? { container, member } : null;
}

/** Why an emailed report did not reach the client, after the report itself was sent. */
const EMAIL_MESSAGES = {
  sent: "Report sent. The client has it by email, with the PDF attached.",
  pdf_failed: "Report sent, but the PDF could not be made, so no email went out. Open the report and try sending the email again.",
  too_large: "Report sent, but the PDF is too large to email (too many photos). Download it from the report and share it.",
  email_failed: "Report sent, but the email could not be delivered. Open the report and try sending the email again.",
} as const;

/** The largest PDF the email provider takes, with room for the encoding. */
const MAX_EMAIL_PDF_BYTES = 9_500_000;

/**
 * Emails a sent report's PDF to the typed addresses. The PDF is the stored record (drawn and kept on first use). The key makes a
 * double tap one email.
 */
async function emailReport(container: Awaited<ReturnType<typeof getContainer>>, id: string, to: string[], company: string, replyTo: string | undefined): Promise<keyof typeof EMAIL_MESSAGES> {
  const report = await container.getReport(id);
  const pdf = await container.reportPdf(id);
  if (!report || !pdf.ok) return "pdf_failed";
  if (pdf.bytes.length > MAX_EMAIL_PDF_BYTES) return "too_large";
  const sent = await container.sendEmail(
    reportEmail({
      company,
      reportNumber: formatReportNumber(report.number),
      clientName: report.clientName,
      technician: report.technicianName,
      workDate: report.workDate,
      summary: report.summary,
      to,
      replyTo,
      pdf: { name: pdf.name, bytes: pdf.bytes },
      idempotencyKey: `report-email-${id}-${to.map((address) => address.toLowerCase()).sort().join(",")}`.slice(0, 250),
    }),
  );
  return sent.ok ? "sent" : "email_failed";
}

/**
 * Sends a saved draft and emails it to the addresses the technician typed (SP-13). No confirmation link and no step for the client:
 * the report is sent (status Sent) and the client gets the PDF. The database checks readiness again and is the only way out of draft.
 */
export async function sendReportAction(id: string, input: unknown): Promise<LifecycleState> {
  const context = await moduleMember();
  if (!context || !idSchema.safeParse(id).success) return { success: false, message: "You can't send this report." };
  if (!canReport(context.member.role, "send", true)) return { success: false, message: "You can't send this report." };
  const parsed = sendSchema.safeParse(input);
  if (!parsed.success) return { success: false, message: "Type the client's email address." };
  const recipients = parseRecipients(parsed.data.recipients);
  if (!recipients.ok) return { success: false, message: recipients.reason };

  const draft = await context.container.getReport(id);
  if (!draft) return { success: false, message: "You can't send this report." };
  const ready = readyToSend(draft, "none");
  if (!ready.ok) return { success: false, message: ready.reasons.join(" ") };

  const sent = await context.container.sendReport(id, "none", null, null);
  if (!sent.ok) {
    if (sent.reason === "not_ready") return { success: false, message: NOT_READY[sent.hint ?? ""] ?? "The report is not ready to send." };
    if (sent.reason === "locked") return { success: false, message: "This report was already sent." };
    if (sent.reason === "not_found" || sent.reason === "forbidden") return { success: false, message: "You can't send this report." };
    return { success: false, message: "The report could not be sent. Try again in a moment." };
  }
  revalidatePath("/technical-reports");
  revalidatePath(`/technical-reports/${id}`);
  const delivered = await emailReport(context.container, id, recipients.emails, context.member.orgName, context.member.email);
  return { success: true, id, message: EMAIL_MESSAGES[delivered] };
}

/** Emails a sent report again, to the addresses typed now: for a failed email, or someone else who needs it. */
export async function emailReportAction(id: string, input: unknown): Promise<LifecycleState> {
  const context = await moduleMember();
  if (!context || !idSchema.safeParse(id).success) return { success: false, message: "You can't email this report." };
  if (!canReport(context.member.role, "send", true)) return { success: false, message: "You can't email this report." };
  const parsed = sendSchema.safeParse(input);
  const recipients = parseRecipients(parsed.success ? parsed.data.recipients : "");
  if (!recipients.ok) return { success: false, message: recipients.reason };
  const report = await context.container.getReport(id);
  if (!report || report.status === "draft") return { success: false, message: "Send the report first." };
  const delivered = await emailReport(context.container, id, recipients.emails, context.member.orgName, context.member.email);
  return delivered === "sent" ? { success: true, id, message: "Emailed, with the PDF attached." } : { success: false, message: EMAIL_MESSAGES[delivered].replace(/^Report sent, but /, "").replace(/^./, (first) => first.toUpperCase()) };
}

/** Copies a sent report into a new draft that corrects it. The sent report stays as it was. */
export async function createVersionAction(id: string, authorName: string): Promise<LifecycleState> {
  const context = await moduleMember();
  if (!context || !idSchema.safeParse(id).success) return { success: false, message: "You can't correct this report." };
  if (!canReport(context.member.role, "create_version", true)) return { success: false, message: "You can't correct this report." };
  const name = authorName.trim().slice(0, LIMITS.name) || context.member.email;
  const made = await context.container.createReportVersion(id, name);
  if (!made.ok) {
    if (made.reason === "not_latest") return { success: false, message: "A newer version of this report already exists." };
    if (made.reason === "already_draft") return { success: false, message: "This report is still a draft: edit it instead." };
    return { success: false, message: "The correction could not be created. Try again in a moment." };
  }
  revalidatePath("/technical-reports");
  return { success: true, id: made.id, message: "Correction started." };
}

/** Makes a new link and emails it again, for a report still awaiting the client's confirmation. The old link stops working. */
export async function resendConfirmLinkAction(id: string): Promise<LifecycleState> {
  const context = await moduleMember();
  if (!context || !idSchema.safeParse(id).success) return { success: false, message: "You can't send this link." };
  if (!canReport(context.member.role, "send", true)) return { success: false, message: "You can't send this link." };
  const report = await context.container.getReport(id);
  if (!report || report.status !== "awaiting_confirmation") return { success: false, message: "This report is not waiting for the client's confirmation." };
  const delivered = await deliverConfirmLink(context.container, id, context.member.orgName, context.member.email);
  revalidatePath(`/technical-reports/${id}`);
  return delivered === "sent" ? { success: true, id, message: DELIVERY_MESSAGES.sent } : { success: false, message: DELIVERY_MESSAGES[delivered] };
}
