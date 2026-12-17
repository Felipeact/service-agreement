"use server";

import { z } from "zod";
import { getContainer } from "@/composition";
import { TECHNICAL_REPORTS_MODULE, canReport, hasModule } from "@/domain/technical-reports";
import { ASSISTANT_EXHAUSTED_MESSAGE, ASSISTANT_SESSION_SECONDS, ASSISTANT_MAX_TURN_CHARS, ASSISTANT_MAX_TURNS, NAMEPLATE_MAX_BASE64, WRITE_UP_MAX_TURNS, type AssistantDraft } from "@/domain/technical-reports/assistant";
import { CHECKLIST_RESULTS, LIMITS, REPORT_KINDS } from "@/domain/technical-reports";

export type AssistantStartState = { success: true; token: string; maxSessionSeconds: number; remainingSeconds: number } | { success: false; message: string };
export type AssistantTurnState = { success: true; reply: string; draft: AssistantDraft } | { success: false; message: string };
export type AssistantSpeechState = { success: true; audio: string; mime: string } | { success: false; message: string };

const DENIED = "You can't use this here.";
const OFF = "Field Reports is not switched on for your company.";

/** The assistant is for people who can write a draft report, in a company that has the module. */
async function allowed() {
  const container = await getContainer();
  const member = await container.currentMember();
  if (member.status !== "member" || !canReport(member.role, "edit_draft", true)) return { container, message: DENIED };
  const modules = await container.reportModules().catch(() => []);
  if (!hasModule(modules, TECHNICAL_REPORTS_MODULE)) return { container, message: OFF };
  return { container, message: null };
}

/** Gives the phone a short-lived pass to listen live. The company's key stays on the server. */
export async function startAssistantAction(): Promise<AssistantStartState> {
  const { container, message } = await allowed();
  if (message) return { success: false, message };
  const started = await container.startAssistant();
  if (!started.ok) return { success: false, message: started.reason === "exhausted" ? ASSISTANT_EXHAUSTED_MESSAGE : started.reason === "forbidden" ? DENIED : "The assistant is not available right now. You can write the report by hand." };
  return { success: true, token: started.token, maxSessionSeconds: started.maxSessionSeconds, remainingSeconds: started.remainingSeconds };
}

/** Closes a session: the seconds that were not used go back to today's allowance. Best effort, and never an error for the person. */
export async function endAssistantAction(unusedSeconds: unknown): Promise<void> {
  const { container, message } = await allowed();
  if (message) return;
  const parsed = z.number().int().min(0).max(ASSISTANT_SESSION_SECONDS).safeParse(unusedSeconds);
  if (!parsed.success) return;
  try {
    await container.endAssistant(parsed.data);
  } catch {
    // The time simply is not given back; the session is over either way.
  }
}

const itemSchema = z.object({ description: z.string().max(LIMITS.name), result: z.enum(CHECKLIST_RESULTS).nullable(), note: z.string().max(LIMITS.note) });
const draftSchema = z.object({
  kind: z.enum(REPORT_KINDS),
  clientName: z.string().max(LIMITS.name),
  siteAddress: z.string().max(300),
  summary: z.string().max(LIMITS.summary),
  description: z.string().max(LIMITS.description),
  recommended: z.string().max(LIMITS.name * LIMITS.recommended),
  units: z.array(z.object({ tag: z.string().max(60), type: z.string().max(LIMITS.name), model: z.string().max(120), serial: z.string().max(120), items: z.array(itemSchema).max(LIMITS.itemsPerUnit) })).max(LIMITS.units),
});
const turnsSchema = z.array(z.object({ role: z.enum(["technician", "assistant"]), text: z.string().max(ASSISTANT_MAX_TURN_CHARS) })).min(1).max(ASSISTANT_MAX_TURNS * 2);

/**
 * One turn: what was said so far and the draft, back comes what to say and the draft with any proposed changes. Nothing is saved;
 * the technician reviews the draft in the editor and saves it themselves.
 */
export async function assistantTurnAction(input: unknown): Promise<AssistantTurnState> {
  const { container, message } = await allowed();
  if (message) return { success: false, message };
  const parsed = z.object({ draft: draftSchema, turns: turnsSchema }).safeParse(input);
  if (!parsed.success) return { success: false, message: "That could not be understood. Try again." };
  const answer = await container.assistantTurn(parsed.data.draft, parsed.data.turns);
  if (!answer.ok) return { success: false, message: "The assistant could not answer just now." };
  return { success: true, reply: answer.reply, draft: answer.draft };
}

export type WriteUpState = { success: true; draft: AssistantDraft; changed: boolean } | { success: false; message: string };

/**
 * Writes the report's Summary, Description of work, Recommended work and each needs-work check's work needed from the whole
 * conversation (SP-11). Nothing is saved here: the screen saves the draft, and the technician reviews it before sending.
 */
export async function writeUpConversationAction(input: unknown): Promise<WriteUpState> {
  const { container, message } = await allowed();
  if (message) return { success: false, message };
  const turns = z.array(z.object({ role: z.enum(["technician", "assistant"]), text: z.string().max(ASSISTANT_MAX_TURN_CHARS) })).min(1).max(WRITE_UP_MAX_TURNS);
  const parsed = z.object({ draft: draftSchema, turns }).safeParse(input);
  if (!parsed.success) return { success: false, message: "That could not be understood." };
  const written = await container.writeUpConversation(parsed.data.draft, parsed.data.turns);
  if (!written.ok) return { success: false, message: "The write-up isn't available right now. Your conversation is kept; write the summary in the editor." };
  return { success: true, draft: written.draft, changed: written.changed };
}

/** The assistant's voice for one reply, as a base64 MP3. Only the words of the reply are sent to the voice service. */
export async function speakAssistantAction(text: unknown): Promise<AssistantSpeechState> {
  const { container, message } = await allowed();
  if (message) return { success: false, message };
  const parsed = z.string().trim().min(1).max(600).safeParse(text);
  if (!parsed.success) return { success: false, message: "Nothing to say." };
  const spoken = await container.speakAssistant(parsed.data);
  if (!spoken.ok) return { success: false, message: "The voice is not available right now. The words are on screen." };
  return { success: true, audio: Buffer.from(spoken.audio).toString("base64"), mime: spoken.mime };
}

export type NameplateState = { success: true; make: string; model: string; serial: string } | { success: false; message: string };

/**
 * Reads one nameplate photo the technician asked for. The picture is sent to the AI once and not stored; what comes back is only a
 * proposal that the technician confirms before it touches the draft.
 */
export async function readNameplateAction(input: unknown): Promise<NameplateState> {
  const { container, message } = await allowed();
  if (message) return { success: false, message };
  const parsed = z.object({ mime: z.enum(["image/jpeg", "image/png", "image/webp"]), base64: z.string().min(1).max(NAMEPLATE_MAX_BASE64).regex(/^[A-Za-z0-9+/=]+$/) }).safeParse(input);
  if (!parsed.success) return { success: false, message: "That picture could not be used. Try again." };
  const read = await container.readNameplate(parsed.data);
  if (!read.ok) return { success: false, message: read.reason === "unreadable" ? "I couldn't read the plate. Move closer, hold steady, or say the model and serial." : "Reading the plate isn't available right now. Say the model and serial instead." };
  return { success: true, ...read.plate };
}
