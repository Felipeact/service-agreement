"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContainer } from "@/composition";
import { TECHNICAL_REPORTS_MODULE, canReport, hasModule } from "@/domain/technical-reports";
import type { ShelfResult } from "@/application/ports";

/** What the list gets back: a typed result, never a thrown error. */
export type ShelfState = { success: true; message: string } | { success: false; message: string };

const idSchema = z.string().uuid();

/** The member and the report, when the member may act on it at all; `null` otherwise (a hidden and a missing report look the same). */
async function reportFor(id: string) {
  if (!idSchema.safeParse(id).success) return null;
  const container = await getContainer();
  const member = await container.currentMember();
  if (member.status !== "member") return null;
  const modules = await container.reportModules().catch(() => []);
  if (!hasModule(modules, TECHNICAL_REPORTS_MODULE)) return null;
  const report = await container.getReport(id);
  return report ? { container, member, report, isAuthor: report.authorId === member.userId } : null;
}

const FAILED: Record<Exclude<ShelfResult, { ok: true }>["reason"], string> = {
  forbidden: "You can't change this report.",
  not_found: "That report is no longer there.",
  locked: "A finished report can't be deleted. Archive it instead.",
  invalid: "Only a finished report can be archived. Delete a draft instead.",
  not_set_up: "Archiving isn't switched on yet. Ask your account owner.",
  unavailable: "That didn't work. Try again in a moment.",
};

function done(result: ShelfResult, message: string): ShelfState {
  if (!result.ok) return { success: false, message: FAILED[result.reason] };
  revalidatePath("/technical-reports");
  return { success: true, message };
}

/** Deletes a draft for good, with its photos (SP-19). A finished report is never deleted; the database refuses it too. */
export async function deleteDraftAction(id: string): Promise<ShelfState> {
  const found = await reportFor(id);
  if (!found || !canReport(found.member.role, "delete_draft", found.isAuthor)) return { success: false, message: "You can't delete this report." };
  if (found.report.status !== "draft") return { success: false, message: FAILED.locked };
  return done(await found.container.deleteDraftReport(id), "Draft deleted.");
}

/** Puts a finished report away: it leaves the list and shows under Archived. Nothing on the report changes. */
export async function archiveReportAction(id: string): Promise<ShelfState> {
  const found = await reportFor(id);
  if (!found || !canReport(found.member.role, "archive", found.isAuthor)) return { success: false, message: "You can't archive this report." };
  if (found.report.status === "draft") return { success: false, message: FAILED.invalid };
  return done(await found.container.archiveReport(id), "Report archived.");
}

/** Brings an archived report back to the list. */
export async function restoreReportAction(id: string): Promise<ShelfState> {
  const found = await reportFor(id);
  if (!found || !canReport(found.member.role, "archive", found.isAuthor)) return { success: false, message: "You can't restore this report." };
  return done(await found.container.restoreReport(id), "Report restored.");
}
