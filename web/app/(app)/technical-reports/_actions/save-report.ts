"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContainer } from "@/composition";
import { CHECKLIST_RESULTS, LIMITS, REPORT_KINDS, TECHNICAL_REPORTS_MODULE, canReport, hasModule, validateReportDraft } from "@/domain/technical-reports";

/** What the editor gets back: a typed result, never a thrown error and never another person's data. */
export type SaveReportState =
  | { success: true; id: string; message: string }
  | { success: false; message: string; errors?: Record<string, string> };

const itemSchema = z.object({
  description: z.string().max(LIMITS.name),
  result: z.enum(CHECKLIST_RESULTS).nullable(),
  note: z.string().max(LIMITS.note).nullable(),
});
const unitSchema = z.object({
  id: z.string().uuid().nullable().optional(),
  tag: z.string().max(60).nullable(),
  type: z.string().max(LIMITS.name),
  model: z.string().max(120).nullable(),
  serial: z.string().max(120).nullable(),
  assetId: z.string().uuid().nullable(),
  items: z.array(itemSchema).max(LIMITS.itemsPerUnit),
});
const payloadSchema = z.object({
  kind: z.enum(REPORT_KINDS),
  workDate: z.string().max(10),
  clientName: z.string().max(LIMITS.name),
  siteAddress: z.string().max(300).nullable(),
  clientEmail: z.string().max(254).nullable(),
  summary: z.string().max(LIMITS.summary),
  description: z.string().max(LIMITS.description),
  recommendedWork: z.array(z.string().max(LIMITS.name)).max(LIMITS.recommended),
  units: z.array(unitSchema).max(LIMITS.units),
  authorName: z.string().trim().min(1).max(LIMITS.name),
  customerId: z.string().uuid().nullable().optional(),
  siteId: z.string().uuid().nullable().optional(),
  agreementId: z.string().uuid().nullable().optional(),
});
export type SaveReportPayload = z.infer<typeof payloadSchema>;

const REFUSALS = {
  forbidden: "You can't change this report.",
  not_found: "This report no longer exists.",
  locked: "This report was already sent. Create a correction instead.",
  invalid: "Some of the report is not valid. Check the highlighted fields.",
  unavailable: "The report could not be saved. Try again in a moment.",
} as const;

/** Creates (`id` null) or updates a draft. Authentication, the module and the author rule are checked here and again by the database. */
export async function saveReportAction(id: string | null, input: unknown): Promise<SaveReportState> {
  const container = await getContainer();
  const member = await container.currentMember();
  if (member.status !== "member") return { success: false, message: "Sign in again to save this report." };
  if (!canReport(member.role, id ? "edit_draft" : "create", true)) return { success: false, message: REFUSALS.forbidden };
  const modules = await container.reportModules().catch(() => []);
  if (!hasModule(modules, TECHNICAL_REPORTS_MODULE)) return { success: false, message: "Technical reports are not switched on for your company." };

  const parsed = payloadSchema.safeParse(input);
  if (!parsed.success) return { success: false, message: REFUSALS.invalid };
  const { authorName, customerId, siteId, agreementId, ...draft } = parsed.data;
  const checked = validateReportDraft({ ...draft, units: draft.units.map((unit) => ({ ...unit, photoCaptions: [] })) });
  if (!checked.ok) return { success: false, message: REFUSALS.invalid, errors: checked.errors };

  const saved = await container.saveReport(id, { ...checked.value, authorName, customerId: customerId ?? null, siteId: siteId ?? null, agreementId: agreementId ?? null });
  if (!saved.ok) return { success: false, message: REFUSALS[saved.reason] };
  revalidatePath("/technical-reports");
  return { success: true, id: saved.id, message: "Saved." };
}
