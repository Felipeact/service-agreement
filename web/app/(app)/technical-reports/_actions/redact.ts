"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContainer } from "@/composition";
import { TECHNICAL_REPORTS_MODULE, canReport, hasModule, validateRetentionYears } from "@/domain/technical-reports";

export type RedactState = { success: true; message: string } | { success: false; message: string };

const input = z.object({
  reportId: z.string().uuid(),
  reason: z.string().trim().min(3, "Give a reason of at least 3 characters.").max(500, "The reason can be up to 500 characters."),
});

const REFUSALS = {
  forbidden: "Only an owner or admin can remove personal data.",
  not_found: "This report no longer exists.",
  invalid: "A draft is edited, not redacted.",
  already: "This report's personal data was already removed.",
  reason: "Give a reason of at least 3 characters.",
  locked: "This report can't be changed.",
  unavailable: "It could not be done right now. Try again in a moment.",
} as const;

/**
 * Removes the site contact's personal data from a sent report: the client's email, and the name and role of whoever signed. Owners and
 * admins only, once per report, with a written reason, and audited. The rest of the report stays exactly as sent.
 */
export async function redactReportAction(reportId: unknown, reason: unknown): Promise<RedactState> {
  const container = await getContainer();
  const member = await container.currentMember();
  if (member.status !== "member" || !canReport(member.role, "redact", false)) return { success: false, message: REFUSALS.forbidden };
  const modules = await container.reportModules().catch(() => []);
  if (!hasModule(modules, TECHNICAL_REPORTS_MODULE)) return { success: false, message: "Technical reports are not switched on for your company." };

  const parsed = input.safeParse({ reportId, reason });
  if (!parsed.success) return { success: false, message: parsed.error.issues[0]?.message ?? REFUSALS.reason };
  const result = await container.redactReport(parsed.data.reportId, parsed.data.reason);
  if (!result.ok) return { success: false, message: REFUSALS[result.reason] };
  revalidatePath("/technical-reports/retention");
  revalidatePath(`/technical-reports/${parsed.data.reportId}`);
  return { success: true, message: "Personal data removed." };
}

/** Sets how many years a company keeps a sent report's personal data before it is listed for removal. Owners and admins only. */
export async function setRetentionYearsAction(years: unknown): Promise<RedactState> {
  const container = await getContainer();
  const member = await container.currentMember();
  if (member.status !== "member" || !canReport(member.role, "redact", false)) return { success: false, message: REFUSALS.forbidden };
  const modules = await container.reportModules().catch(() => []);
  if (!hasModule(modules, TECHNICAL_REPORTS_MODULE)) return { success: false, message: "Technical reports are not switched on for your company." };
  const checked = validateRetentionYears(years);
  if (!checked.ok) return { success: false, message: checked.reason };
  const saved = await container.setReportRetentionYears(member.orgId, checked.years);
  if (!saved.ok) return { success: false, message: saved.reason === "forbidden" ? REFUSALS.forbidden : REFUSALS.unavailable };
  revalidatePath("/technical-reports/retention");
  return { success: true, message: `Retention period set to ${checked.years} ${checked.years === 1 ? "year" : "years"}.` };
}
