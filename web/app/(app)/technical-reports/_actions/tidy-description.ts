"use server";

import { z } from "zod";
import { getContainer } from "@/composition";
import { TECHNICAL_REPORTS_MODULE, TIDY_DAILY_LIMIT, TIDY_EXHAUSTED_MESSAGE, canReport, hasModule, tidyIsFaithful } from "@/domain/technical-reports";

/** What the editor gets back. A proposal is only text: it changes nothing until the technician accepts it. */
export type TidyState = { success: true; text: string } | { success: false; message: string };

/** Notes shorter than this have nothing to tidy; longer than the cap would cost more than a report description is worth. */
const TIDY_MIN = 15;
const TIDY_MAX = 4000;

const inputSchema = z.string().trim().min(TIDY_MIN, "Write a little more first.").max(TIDY_MAX, `Notes can be up to ${TIDY_MAX} characters.`);

/**
 * Proposes a tidier description of what the technician typed. Only that text goes to the AI, never the client, site or company. A
 * proposal that adds, drops or changes a number is thrown away, so the AI cannot invent a reading or a count.
 */
export async function tidyDescriptionAction(notes: unknown): Promise<TidyState> {
  const container = await getContainer();
  const member = await container.currentMember();
  if (member.status !== "member" || !canReport(member.role, "edit_draft", true)) return { success: false, message: "You can't use this here." };
  const modules = await container.reportModules().catch(() => []);
  if (!hasModule(modules, TECHNICAL_REPORTS_MODULE)) return { success: false, message: "Technical reports are not switched on for your company." };

  const parsed = inputSchema.safeParse(notes);
  if (!parsed.success) return { success: false, message: parsed.error.issues[0]?.message ?? "Write a little more first." };
  // The use is taken before the AI is called, so a burst of taps cannot slip past the daily limit.
  const use = await container.takeTidyUse(TIDY_DAILY_LIMIT);
  if (!use.ok) return { success: false, message: use.reason === "exhausted" ? TIDY_EXHAUSTED_MESSAGE : "The suggestion is not available right now. Your words are unchanged." };
  const proposal = await container.tidyReportDescription(parsed.data);
  if (!proposal.ok) {
    await container.giveBackTidyUse(); // the AI could not answer, so it does not cost the member a suggestion
    return { success: false, message: "The suggestion is not available right now. Your words are unchanged." };
  }
  if (!tidyIsFaithful(parsed.data, proposal.text)) return { success: false, message: "The suggestion changed your numbers, so it was dropped. Your words are unchanged." };
  return { success: true, text: proposal.text };
}
