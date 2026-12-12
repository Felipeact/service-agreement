"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContainer } from "@/composition";
import { deliverConfirmLink, type DeliverResult } from "./deliver-link";
import { LIMITS, SIGNOFF_MODES, TECHNICAL_REPORTS_MODULE, canReport, hasModule } from "@/domain/technical-reports";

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
const sendSchema = z.object({
  mode: z.enum(SIGNOFF_MODES),
  signoffName: z.string().trim().max(LIMITS.name).nullable(),
  signoffRole: z.string().trim().max(LIMITS.name).nullable(),
});

async function moduleMember() {
  const container = await getContainer();
  const member = await container.currentMember();
  if (member.status !== "member") return null;
  const modules = await container.reportModules().catch(() => []);
  return hasModule(modules, TECHNICAL_REPORTS_MODULE) ? { container, member } : null;
}

/** Sends a saved draft. The database checks readiness again and is the only way out of draft. */
export async function sendReportAction(id: string, input: unknown): Promise<LifecycleState> {
  const context = await moduleMember();
  if (!context || !idSchema.safeParse(id).success) return { success: false, message: "You can't send this report." };
  if (!canReport(context.member.role, "send", true)) return { success: false, message: "You can't send this report." };
  const parsed = sendSchema.safeParse(input);
  if (!parsed.success) return { success: false, message: "Choose how the client confirms." };
  const { mode, signoffName, signoffRole } = parsed.data;
  if (mode === "on_site" && !signoffName) return { success: false, message: NOT_READY.signoff_name_missing };

  const sent = await context.container.sendReport(id, mode, mode === "on_site" ? signoffName : null, mode === "on_site" ? (signoffRole || null) : null);
  if (!sent.ok) {
    if (sent.reason === "not_ready") return { success: false, message: NOT_READY[sent.hint ?? ""] ?? "The report is not ready to send." };
    if (sent.reason === "locked") return { success: false, message: "This report was already sent." };
    if (sent.reason === "not_found" || sent.reason === "forbidden") return { success: false, message: "You can't send this report." };
    return { success: false, message: "The report could not be sent. Try again in a moment." };
  }
  revalidatePath("/technical-reports");
  revalidatePath(`/technical-reports/${id}`);
  if (mode !== "link") return { success: true, id, message: "Report sent." };
  const delivered = await deliverConfirmLink(context.container, id, context.member.orgName, context.member.email);
  return { success: true, id, message: DELIVERY_MESSAGES[delivered] };
}

/** A drawn signature is a small PNG; anything larger or not a PNG is refused before it is stored. */
const SIGNATURE_MAX_BYTES = 300 * 1024;
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47];

/**
 * Sends a draft with the client signing on site, keeping the drawn signature. The image is stored while the report is still a draft,
 * the report is sent through `sendReportAction` (so every send rule applies once), and the image is then recorded on it. If the send
 * is refused the image is thrown away; if only the recording fails the report is still sent, and the message says so.
 */
export async function sendSignedReportAction(id: string, form: FormData): Promise<LifecycleState> {
  const context = await moduleMember();
  if (!context || !idSchema.safeParse(id).success || !canReport(context.member.role, "send", true)) return { success: false, message: "You can't send this report." };
  const file = form.get("signature");
  if (!(file instanceof Blob) || file.size < 100 || file.size > SIGNATURE_MAX_BYTES) return { success: false, message: "Draw the client's signature first." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!PNG_MAGIC.every((value, index) => bytes[index] === value)) return { success: false, message: "The signature could not be read. Draw it again." };
  const name = String(form.get("signoffName") ?? "").trim();
  if (!name) return { success: false, message: NOT_READY.signoff_name_missing };

  const uploaded = await context.container.uploadReportSignature(id, crypto.randomUUID(), bytes);
  if (!uploaded.ok) return { success: false, message: uploaded.reason === "locked" ? "This report was already sent." : "The signature could not be saved. Try again in a moment." };

  const sent = await sendReportAction(id, { mode: "on_site", signoffName: name, signoffRole: String(form.get("signoffRole") ?? "").trim() || null });
  if (!sent.success) {
    await context.container.discardReportSignature(uploaded.path);
    return sent;
  }
  const attached = await context.container.attachReportSignature(id, uploaded.path);
  revalidatePath(`/technical-reports/${id}`);
  return attached.ok ? sent : { success: true, id, message: "Report sent, but the signature image could not be saved with it. The signer's name is recorded." };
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
