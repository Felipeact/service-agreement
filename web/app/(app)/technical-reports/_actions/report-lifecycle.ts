"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContainer } from "@/composition";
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
  return { success: true, id, message: "Report sent." };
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
