import type { AssistantAllowance, AssistantBrain, ConversationWriter, AssistantTokenIssuer, NameplatePhoto, NameplateReader, SpeechSynthesizer } from "@/application/ports";
import {
  ASSISTANT_DID_NOT_CATCH,
  ASSISTANT_MAX_TURNS,
  ASSISTANT_MAX_TURN_CHARS,
  ASSISTANT_DAILY_SECONDS,
  ASSISTANT_SESSION_SECONDS,
  NAMEPLATE_MAX_BASE64,
  nameplateIsEmpty,
  readNameplate,
  type Nameplate,
  applyPatch,
  keepWhatWasHeard,
  missingFromDraft,
  readAssistantAnswer,
  replyIsFaithful,
  type AssistantDraft,
  type AssistantTurn,
  WRITE_UP_MAX_TURNS,
  applyWriteUp,
  keepFaithfulWriteUp,
  readWriteUp,
} from "@/domain/technical-reports/assistant";

export type StartAssistant = () => Promise<
  { ok: true; token: string; expiresInSeconds: number; maxSessionSeconds: number; remainingSeconds: number } | { ok: false; reason: "exhausted" | "forbidden" | "unavailable" }
>;

/**
 * Opens a session: takes the session's time from today's allowance first, then hands the phone a live-speech pass that cannot run longer
 * than that time. If the pass cannot be issued, the time is given back.
 */
export function makeStartAssistant({ tokens, allowance }: { tokens: AssistantTokenIssuer; allowance: AssistantAllowance }): StartAssistant {
  return async () => {
    const time = await allowance.take(ASSISTANT_DAILY_SECONDS, ASSISTANT_SESSION_SECONDS);
    if (!time.ok) return { ok: false, reason: time.reason };
    const result = await tokens.issue(time.granted);
    if (!result.ok) {
      await allowance.giveBack(time.granted);
      return { ok: false, reason: "unavailable" };
    }
    return { ...result, maxSessionSeconds: time.granted, remainingSeconds: time.remaining };
  };
}

/** Closes a session: the seconds that were not used go back to today's allowance. Never more than one session's worth. */
export function makeEndAssistant({ allowance }: { allowance: AssistantAllowance }) {
  return async (unusedSeconds: number): Promise<void> => {
    const seconds = Math.max(0, Math.min(ASSISTANT_SESSION_SECONDS, Math.floor(unusedSeconds)));
    if (seconds > 0) await allowance.giveBack(seconds);
  };
}

export type AssistantReply = { ok: true; reply: string; draft: AssistantDraft; changed: boolean } | { ok: false };

/**
 * One turn of the conversation. The AI answers and proposes; only what the technician actually said survives. A reply that states a
 * number nobody said is replaced by a request to repeat, so the assistant never speaks an invented value.
 */
export function makeAssistantTurn({ brain }: { brain: AssistantBrain }) {
  return async (draft: AssistantDraft, rawTurns: AssistantTurn[]): Promise<AssistantReply> => {
    const turns = rawTurns.slice(-ASSISTANT_MAX_TURNS).map((turn) => ({ role: turn.role, text: turn.text.slice(0, ASSISTANT_MAX_TURN_CHARS) }));
    if (turns.length === 0 || turns[turns.length - 1]?.role !== "technician") return { ok: false };
    const result = await brain.respond({ draft, turns, missing: missingFromDraft(draft) });
    if (!result.ok) return { ok: false };
    const answer = readAssistantAnswer(result.answer);
    if (!answer) return { ok: false };
    if (!replyIsFaithful(answer.reply, turns, draft)) return { ok: true, reply: ASSISTANT_DID_NOT_CATCH, draft, changed: false };
    const patch = keepWhatWasHeard(answer.patch, turns, draft);
    const next = applyPatch(draft, patch);
    return { ok: true, reply: answer.reply, draft: next, changed: JSON.stringify(next) !== JSON.stringify(draft) };
  };
}

/** The spoken voice for one short reply. Long text is cut, because the assistant speaks in short sentences. */
export function makeSpeakAssistant({ voice }: { voice: SpeechSynthesizer }) {
  return async (text: string) => {
    const spoken = text.trim().slice(0, 600);
    if (spoken === "") return { ok: false as const };
    return voice.speak(spoken);
  };
}

export type ReadNameplateResult = { ok: true; plate: Nameplate } | { ok: false; reason: "unavailable" | "unreadable" };

/** One photo in, a proposed make, model and serial out. A picture with nothing legible is reported as such, never filled in. */
export function makeReadNameplate({ reader }: { reader: NameplateReader }) {
  return async (photo: NameplatePhoto): Promise<ReadNameplateResult> => {
    if (photo.base64.length === 0 || photo.base64.length > NAMEPLATE_MAX_BASE64) return { ok: false, reason: "unreadable" };
    const result = await reader.read(photo);
    if (!result.ok) return { ok: false, reason: "unavailable" };
    const plate = readNameplate(result.answer);
    if (!plate || nameplateIsEmpty(plate)) return { ok: false, reason: "unreadable" };
    return { ok: true, plate };
  };
}

export type WriteUpResult = { ok: true; draft: AssistantDraft; changed: boolean } | { ok: false };

/**
 * The write-up (SP-11): the whole conversation goes to the AI once, which writes the Summary, the Description of work, the
 * Recommended work and what work is needed on each needs-work check. Only what the technician said survives (no invented numbers);
 * the technician still reviews the draft before it is sent.
 */
export function makeWriteUpConversation({ writer }: { writer: ConversationWriter }) {
  return async (draft: AssistantDraft, rawTurns: AssistantTurn[]): Promise<WriteUpResult> => {
    const turns = rawTurns.slice(-WRITE_UP_MAX_TURNS).map((turn) => ({ role: turn.role, text: turn.text.slice(0, ASSISTANT_MAX_TURN_CHARS) }));
    if (!turns.some((turn) => turn.role === "technician" && turn.text.trim() !== "")) return { ok: false };
    const result = await writer.writeUp({ draft, turns });
    if (!result.ok) return { ok: false };
    const writeUp = readWriteUp(result.answer);
    if (!writeUp) return { ok: false };
    const next = applyWriteUp(draft, keepFaithfulWriteUp(writeUp, turns, draft));
    return { ok: true, draft: next, changed: JSON.stringify(next) !== JSON.stringify(draft) };
  };
}
