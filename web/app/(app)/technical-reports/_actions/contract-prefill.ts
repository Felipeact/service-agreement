"use server";

import { z } from "zod";
import type { ContractOption } from "@/application/ports";
import { getContainer } from "@/composition";
import { TECHNICAL_REPORTS_MODULE, canReport, draftFromPrefill, hasModule, type PrefilledDraft } from "@/domain/technical-reports";

export type ContractSearchState = { success: true; options: ContractOption[] } | { success: false; message: string };
export type PrefillState = { success: true; draft: PrefilledDraft } | { success: false; message: string };

async function writer() {
  const container = await getContainer();
  const member = await container.currentMember();
  if (member.status !== "member" || !canReport(member.role, "create", true)) return null;
  const modules = await container.reportModules().catch(() => []);
  return hasModule(modules, TECHNICAL_REPORTS_MODULE) ? container : null;
}

/** Accepted contracts matching the words typed. The database returns no prices and at most 20 rows. */
export async function searchContractsAction(query: string): Promise<ContractSearchState> {
  const container = await writer();
  if (!container) return { success: false, message: "You can't start a report from a contract." };
  try {
    return { success: true, options: await container.reportContractOptions(typeof query === "string" ? query.slice(0, 100) : "") };
  } catch {
    return { success: false, message: "Contracts could not be loaded. Try again in a moment." };
  }
}

const requestSchema = z.object({ agreementId: z.string().uuid(), workDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

/** What a contract fills in for a report on `workDate`: client, site, units and the checklist due that month. */
export async function loadPrefillAction(agreementId: string, workDate: string): Promise<PrefillState> {
  const container = await writer();
  if (!container) return { success: false, message: "You can't start a report from a contract." };
  const parsed = requestSchema.safeParse({ agreementId, workDate });
  if (!parsed.success) return { success: false, message: "Choose a contract and a work date first." };
  const month = Number(parsed.data.workDate.slice(5, 7));
  if (month < 1 || month > 12) return { success: false, message: "Enter the work date as a real date." };
  try {
    const prefill = await container.reportContractPrefill(parsed.data.agreementId);
    if (!prefill) return { success: false, message: "That contract could not be found." };
    return { success: true, draft: draftFromPrefill(prefill, month) };
  } catch {
    return { success: false, message: "The contract could not be loaded. Try again in a moment." };
  }
}
