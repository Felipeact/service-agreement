"use server";

import { getContainer } from "@/composition";
import { TECHNICAL_REPORTS_MODULE, canReport, hasModule } from "@/domain/technical-reports";

/** What the editor gets back: text to correct, never saved anywhere by the action. */
export type DictationState = { success: true; text: string } | { success: false; message: string };

/** About three minutes of phone audio fits well inside this. */
const MAX_BYTES = 4 * 1024 * 1024;
const ALLOWED = /^audio\/(webm|ogg|mp4|mpeg|wav|x-m4a|aac)(;|$)/i;

/**
 * Turns a spoken note into text for the description. The audio goes to the speech service and is not stored. The text is only a draft: it
 * reaches the report when the technician saves it.
 */
export async function dictateAction(form: FormData): Promise<DictationState> {
  const container = await getContainer();
  const member = await container.currentMember();
  if (member.status !== "member" || !canReport(member.role, "edit_draft", true)) return { success: false, message: "You can't use this here." };
  const modules = await container.reportModules().catch(() => []);
  if (!hasModule(modules, TECHNICAL_REPORTS_MODULE)) return { success: false, message: "Technical reports are not switched on for your company." };

  const file = form.get("audio");
  if (!(file instanceof Blob) || file.size === 0) return { success: false, message: "No recording was received. Try again." };
  if (file.size > MAX_BYTES) return { success: false, message: "That recording is too long. Keep each note under three minutes." };
  if (!ALLOWED.test(file.type)) return { success: false, message: "This recording format is not supported." };

  const result = await container.transcribeDictation({ bytes: new Uint8Array(await file.arrayBuffer()), mime: file.type });
  if (!result.ok) {
    return { success: false, message: result.code === "no_speech" ? "No speech was heard. Try again closer to the microphone." : "Dictation is not available right now. You can type instead." };
  }
  return { success: true, text: result.text };
}
