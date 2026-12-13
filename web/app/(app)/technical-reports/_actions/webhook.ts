"use server";

import { revalidatePath } from "next/cache";
import { getContainer } from "@/composition";
import { TECHNICAL_REPORTS_MODULE, canReport, hasModule } from "@/domain/technical-reports";

/**
 * What the settings page gets back. The secret is in a success on purpose and only there: it is made when the address is saved,
 * shown once for the owner to copy, and never read back from the database by any screen.
 */
export type WebhookState = { success: true; message: string; url: string | null; secret: string | null } | { success: false; message: string };

const FORBIDDEN = "Only an owner or admin can change the webhook.";

async function manager() {
  const container = await getContainer();
  const member = await container.currentMember();
  if (member.status !== "member" || !canReport(member.role, "redact", false)) return { container, error: FORBIDDEN };
  const modules = await container.reportModules().catch(() => []);
  if (!hasModule(modules, TECHNICAL_REPORTS_MODULE)) return { container, error: "Technical reports are not switched on for your company." };
  return { container, error: null };
}

/** Saves the address, after a signed test message reaches it. Saving again makes a new secret, which replaces the old one. */
export async function saveWebhookAction(url: unknown): Promise<WebhookState> {
  const { container, error } = await manager();
  if (error) return { success: false, message: error };
  const result = await container.configureReportWebhook(url).catch(() => null);
  if (!result) return { success: false, message: "The webhook could not be saved right now. Try again in a moment." };
  if (!result.success) return result;
  revalidatePath("/technical-reports/webhook");
  return { success: true, message: "Saved. A test message reached your address. Copy the signing secret now: it is shown only once.", url: result.url, secret: result.secret };
}

/** Takes the address away. Deliveries still waiting are marked failed. */
export async function removeWebhookAction(): Promise<WebhookState> {
  const { container, error } = await manager();
  if (error) return { success: false, message: error };
  const cleared = await container.clearReportWebhook();
  if (!cleared.ok) return { success: false, message: cleared.reason === "forbidden" ? FORBIDDEN : "The webhook could not be removed right now. Try again in a moment." };
  revalidatePath("/technical-reports/webhook");
  return { success: true, message: "Webhook removed. No more messages will be sent.", url: null, secret: null };
}
