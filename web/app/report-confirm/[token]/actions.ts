"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getReportConfirmationContainer } from "@/composition";
import { LIMITS } from "@/domain/technical-reports";
import { hashReportToken, isReportToken } from "@/application/report-link";

export type ConfirmState = { status: "idle" } | { status: "done" } | { status: "error"; message: string };

const inputSchema = z.object({ name: z.string().trim().min(1, "Enter your name.").max(LIMITS.name), role: z.string().trim().max(LIMITS.name) });

const MESSAGES = {
  invalid: "This link does not work.",
  expired: "This link has expired. Ask the company for a new one.",
  used: "This report was already confirmed.",
  name_missing: "Enter your name.",
  unavailable: "The report could not be confirmed. Try again in a moment.",
} as const;

/** The client's confirmation. The token is the credential; nothing here asks who the visitor is. */
export async function confirmReportAction(token: string, _state: ConfirmState, formData: FormData): Promise<ConfirmState> {
  if (!isReportToken(token)) return { status: "error", message: MESSAGES.invalid };
  const parsed = inputSchema.safeParse({ name: formData.get("name") ?? "", role: formData.get("role") ?? "" });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? MESSAGES.name_missing };
  const outcome = await getReportConfirmationContainer().confirm(hashReportToken(token), parsed.data.name, parsed.data.role || null);
  revalidatePath(`/report-confirm/${token}`);
  return outcome === "ok" ? { status: "done" } : { status: "error", message: MESSAGES[outcome] };
}
