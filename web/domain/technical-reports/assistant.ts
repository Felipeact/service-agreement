import { CHECKLIST_RESULTS, LIMITS, REPORT_KINDS, numbersIn, type ChecklistResult, type ReportKind } from "./index";

/**
 * The live field assistant's rules, kept pure. The AI hears the technician and proposes changes to a draft; this file decides what of
 * that proposal is allowed to reach the draft. It never saves anything: the technician reviews the draft in the editor and approves it.
 */

/** A session ends by itself after this long, and no live connection is allowed to outlast it. */
export const ASSISTANT_SESSION_SECONDS = 20 * 60;
/** How much live assistant time one member gets in a day, across all their sessions. */
export const ASSISTANT_DAILY_SECONDS = 20 * 60;
/** What is shown when the day's time is used up. */
export const ASSISTANT_EXHAUSTED_MESSAGE = "You've used today's 20 minutes with the assistant. You can still write the report by hand. It starts again tomorrow.";
/** The most turns the client may send for one reply: enough context, and a ceiling on what one request can cost. */
export const ASSISTANT_MAX_TURNS = 40;
/** A spoken turn longer than this is cut; a person speaking does not go past it in one breath. */
export const ASSISTANT_MAX_TURN_CHARS = 1_500;
/** What the assistant says first when a session opens. */
export const ASSISTANT_GREETING = "Hi, I'm listening. What job are you on?";
/** What the assistant says when it cannot trust its own answer: it asks instead of guessing. */
export const ASSISTANT_DID_NOT_CATCH = "Sorry, I didn't catch that. Could you say it again?";

export type AssistantTurn = { role: "technician" | "assistant"; text: string };

export type AssistantItem = { description: string; result: ChecklistResult | null; note: string };
export type AssistantUnit = { tag: string; type: string; model: string; serial: string; items: AssistantItem[] };

/** The part of a draft the assistant can read and propose. Everything is text, as in the editor. */
export type AssistantDraft = {
  kind: ReportKind;
  clientName: string;
  siteAddress: string;
  summary: string;
  description: string;
  recommended: string;
  units: AssistantUnit[];
};

/** What the AI may change in one turn. A field left out is left alone; a unit or item is matched by its tag or wording. */
export type AssistantPatch = {
  kind?: ReportKind;
  clientName?: string;
  siteAddress?: string;
  summary?: string;
  description?: string;
  /** One line to add to the recommended work. */
  addRecommended?: string;
  units?: AssistantUnitPatch[];
};
export type AssistantUnitPatch = { tag?: string; type?: string; model?: string; serial?: string; items?: { description: string; result?: ChecklistResult | null; note?: string }[] };

export type AssistantAnswer = { reply: string; patch: AssistantPatch };

export const blankAssistantDraft = (): AssistantDraft => ({ kind: "preventive_maintenance", clientName: "", siteAddress: "", summary: "", description: "", recommended: "", units: [] });

const text = (value: unknown, max: number): string | undefined => {
  if (typeof value !== "string") return undefined;
  const clean = value.replace(/\s+/g, " ").trim();
  return clean === "" ? undefined : clean.slice(0, max);
};

/**
 * Reads the AI's structured answer into something safe. Anything of the wrong type is dropped; text is trimmed and cut to the editor's
 * own limits. Returns null when there is no spoken reply at all, because the technician must always hear something back.
 */
export function readAssistantAnswer(raw: unknown): AssistantAnswer | null {
  if (typeof raw !== "object" || raw === null) return null;
  const input = raw as { reply?: unknown; patch?: unknown };
  const reply = text(input.reply, 600);
  if (!reply) return null;
  const source = (typeof input.patch === "object" && input.patch !== null ? input.patch : {}) as Record<string, unknown>;
  const patch: AssistantPatch = {};
  if (typeof source.kind === "string" && (REPORT_KINDS as readonly string[]).includes(source.kind)) patch.kind = source.kind as ReportKind;
  const clientName = text(source.clientName, LIMITS.name);
  if (clientName) patch.clientName = clientName;
  const siteAddress = text(source.siteAddress, 300);
  if (siteAddress) patch.siteAddress = siteAddress;
  const summary = text(source.summary, LIMITS.summary);
  if (summary) patch.summary = summary;
  const description = text(source.description, LIMITS.description);
  if (description) patch.description = description;
  const addRecommended = text(source.addRecommended, LIMITS.name);
  if (addRecommended) patch.addRecommended = addRecommended;
  if (Array.isArray(source.units)) {
    const units: AssistantUnitPatch[] = [];
    for (const entry of source.units.slice(0, LIMITS.units)) {
      if (typeof entry !== "object" || entry === null) continue;
      const unit = entry as Record<string, unknown>;
      const next: AssistantUnitPatch = {};
      const tag = text(unit.tag, 60);
      if (tag) next.tag = tag;
      const type = text(unit.type, LIMITS.name);
      if (type) next.type = type;
      const model = text(unit.model, 120);
      if (model) next.model = model;
      const serial = text(unit.serial, 120);
      if (serial) next.serial = serial;
      if (Array.isArray(unit.items)) {
        const items: NonNullable<AssistantUnitPatch["items"]> = [];
        for (const rawItem of unit.items.slice(0, LIMITS.itemsPerUnit)) {
          if (typeof rawItem !== "object" || rawItem === null) continue;
          const item = rawItem as Record<string, unknown>;
          const description = text(item.description, LIMITS.name);
          if (!description) continue;
          const next2: NonNullable<AssistantUnitPatch["items"]>[number] = { description };
          if (item.result === null) next2.result = null;
          else if (typeof item.result === "string" && (CHECKLIST_RESULTS as readonly string[]).includes(item.result)) next2.result = item.result as ChecklistResult;
          const note = text(item.note, LIMITS.note);
          if (note) next2.note = note;
          items.push(next2);
        }
        if (items.length > 0) next.items = items;
      }
      if (Object.keys(next).length > 0) units.push(next);
    }
    if (units.length > 0) patch.units = units;
  }
  return { reply, patch };
}

const digitRuns = (value: string): string[] => numbersIn(value).map((run) => run.replace(/[.,]/g, ""));

/** Every number the technician said, plus the numbers already in the draft. Nothing else may appear in what the assistant writes down. */
function knownNumbers(turns: AssistantTurn[], draft: AssistantDraft): Set<string> {
  const known = new Set<string>();
  for (const turn of turns) if (turn.role === "technician") for (const run of digitRuns(turn.text)) known.add(run);
  for (const run of digitRuns(JSON.stringify(draft))) known.add(run);
  return known;
}

const isHeard = (value: string | undefined, known: Set<string>): boolean => value === undefined || digitRuns(value).every((run) => known.has(run));

/**
 * Drops every proposed value that holds a number the technician never said, so the AI cannot invent a reading, a count, a model or a
 * serial. Text with no numbers passes. What is dropped is simply not written down; the rest of the proposal stands.
 */
export function keepWhatWasHeard(patch: AssistantPatch, turns: AssistantTurn[], draft: AssistantDraft): AssistantPatch {
  const known = knownNumbers(turns, draft);
  const kept: AssistantPatch = {};
  if (patch.kind) kept.kind = patch.kind;
  for (const field of ["clientName", "siteAddress", "summary", "description", "addRecommended"] as const) {
    const value = patch[field];
    if (value !== undefined && isHeard(value, known)) kept[field] = value;
  }
  if (patch.units) {
    const units: AssistantUnitPatch[] = [];
    for (const unit of patch.units) {
      const next: AssistantUnitPatch = {};
      for (const field of ["tag", "type", "model", "serial"] as const) {
        const value = unit[field];
        if (value !== undefined && isHeard(value, known)) next[field] = value;
      }
      const items = (unit.items ?? []).filter((item) => isHeard(item.description, known) && isHeard(item.note, known)).map((item) => item);
      if (items.length > 0) next.items = items;
      if (Object.keys(next).length > 0) units.push(next);
    }
    if (units.length > 0) kept.units = units;
  }
  return kept;
}

/** Whether what the assistant is about to say states a number nobody said. If so it asks again instead of speaking it. */
export function replyIsFaithful(reply: string, turns: AssistantTurn[], draft: AssistantDraft): boolean {
  return isHeard(reply, knownNumbers(turns, draft));
}

const sameText = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Applies a patch to a draft and returns a new one. A unit is found by its tag (or, with no tag, its type); a check by its wording. */
export function applyPatch(draft: AssistantDraft, patch: AssistantPatch): AssistantDraft {
  const next: AssistantDraft = { ...draft, units: draft.units.map((unit) => ({ ...unit, items: unit.items.map((item) => ({ ...item })) })) };
  if (patch.kind) next.kind = patch.kind;
  if (patch.clientName) next.clientName = patch.clientName;
  if (patch.siteAddress) next.siteAddress = patch.siteAddress;
  if (patch.summary) next.summary = patch.summary;
  if (patch.description) next.description = patch.description;
  if (patch.addRecommended) {
    const lines = next.recommended.split("\n").filter((line) => line.trim() !== "");
    if (!lines.some((line) => sameText(line, patch.addRecommended as string)) && lines.length < LIMITS.recommended) lines.push(patch.addRecommended);
    next.recommended = lines.join("\n");
  }
  for (const change of patch.units ?? []) {
    let unit = next.units.find((existing) => (change.tag ? sameText(existing.tag, change.tag) : change.type ? sameText(existing.type, change.type) : false));
    if (!unit) {
      if (next.units.length >= LIMITS.units) continue;
      unit = { tag: change.tag ?? "", type: change.type ?? "Unit", model: "", serial: "", items: [] };
      next.units.push(unit);
    }
    if (change.tag) unit.tag = change.tag;
    if (change.type) unit.type = change.type;
    if (change.model) unit.model = change.model;
    if (change.serial) unit.serial = change.serial;
    for (const item of change.items ?? []) {
      const existing = unit.items.find((candidate) => sameText(candidate.description, item.description));
      if (existing) {
        if (item.result !== undefined) existing.result = item.result;
        if (item.note) existing.note = item.note;
      } else if (unit.items.length < LIMITS.itemsPerUnit) unit.items.push({ description: item.description, result: item.result ?? null, note: item.note ?? "" });
    }
  }
  return next;
}

/** What the draft still lacks before it can be saved, in the order the assistant should ask. */
export function missingFromDraft(draft: AssistantDraft): string[] {
  const missing: string[] = [];
  if (draft.clientName.trim() === "") missing.push("the client's name");
  if (draft.units.length === 0) missing.push("which unit you worked on");
  if (draft.units.some((unit) => unit.items.length === 0)) missing.push("what you checked or did on each unit");
  for (const unit of draft.units) {
    for (const item of unit.items) {
      if (item.result === "needs_work" && item.note.trim() === "") missing.push(`what work is needed for ${item.description}${unit.tag ? ` on ${unit.tag}` : ""}`);
    }
  }
  if (draft.description.trim() === "" && draft.summary.trim() === "") missing.push("a short description of the work");
  return missing;
}

/** Whether a reply is just the assistant's own words coming back through the microphone, so it is not taken as the technician speaking. */
export function isEcho(heard: string, lastReply: string): boolean {
  const normalise = (value: string) => value.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  const a = normalise(heard);
  const b = normalise(lastReply);
  return a.length >= 6 && b.includes(a);
}

/**
 * True when what the microphone picks up while the assistant speaks is the technician talking over it: at least two words that are
 * not the assistant's own reply coming back through the speaker. A cough, a compressor starting or the echo does not stop it.
 */
export function isBargeIn(heard: string, lastReply: string): boolean {
  const words = heard.trim().split(/\s+/).filter((word) => /[a-z0-9]/i.test(word));
  return words.length >= 2 && !isEcho(heard, lastReply);
}

/** What a nameplate photo gave, as proposed text. An empty string means it could not be read; it is never guessed. */
export type Nameplate = { make: string; model: string; serial: string };

/** The biggest photo a phone may send for one nameplate read (base64 characters, about 1.5 MB of picture). */
export const NAMEPLATE_MAX_BASE64 = 2_000_000;

const PLATE_TEXT = /[^A-Za-z0-9 ./_\-#]/g;

/** One nameplate field: only the characters a make, model or serial uses, trimmed and cut to a sensible length. */
function plateField(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(PLATE_TEXT, "").replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/** Reads the AI's answer for a nameplate. Anything that is not text is treated as unreadable. Null when the answer has no shape at all. */
export function readNameplate(raw: unknown): Nameplate | null {
  if (typeof raw !== "object" || raw === null) return null;
  const record = raw as Record<string, unknown>;
  return { make: plateField(record.make, 60), model: plateField(record.model, 80), serial: plateField(record.serial, 80) };
}

/** True when the picture gave nothing the technician could use. */
export const nameplateIsEmpty = (plate: Nameplate): boolean => plate.make === "" && plate.model === "" && plate.serial === "";

/**
 * Lays a confirmed nameplate over the unit being worked on: the last unit in the draft, or a new one when there is none. Only fields that
 * were read are written, so a blank never erases what the technician already said.
 */
export function applyNameplate(draft: AssistantDraft, plate: Nameplate): AssistantDraft {
  const model = [plate.make, plate.model].filter(Boolean).join(" ");
  const units = draft.units.length > 0 ? draft.units.map((unit) => ({ ...unit, items: [...unit.items] })) : [{ tag: "", type: "", model: "", serial: "", items: [] }];
  const last = units[units.length - 1]!;
  if (model !== "") last.model = model.slice(0, 120);
  if (plate.serial !== "") last.serial = plate.serial;
  return { ...draft, units };
}

/** True when the technician asked to look at the nameplate ("read the nameplate", "scan the plate", "check the data tag"). */
export function isNameplateRequest(heard: string): boolean {
  return /\b(read|scan|check|look at|get)\b[^.?!]{0,30}\b(name ?plate|data plate|data tag|plate|label)\b/i.test(heard);
}

/** True when the technician asked to keep a picture ("take a photo", "keep that picture", "snap a pic"). */
export function isPhotoRequest(heard: string): boolean {
  return /\b(take|keep|snap|save|grab)\b[^.?!]{0,20}\b(photo|picture|pic|shot)\b/i.test(heard);
}

/** What the assistant is called, and the words that wake it when it is standing by. */
export const ASSISTANT_NAME = "Pacts";
export const ASSISTANT_RESUME_GREETING = "I'm back. Carry on when you're ready.";
export const ASSISTANT_STANDBY_REPLY = "Standing by. Say Hey Pacts when you need me.";
export const ASSISTANT_AWAKE_REPLY = "Yes?";
/** A saved session older than this is not offered back: the job has moved on. */
export const ASSISTANT_RESUME_MAX_AGE_MS = 6 * 60 * 60 * 1000;

const WAKE = /^\s*(?:hey|hi|okay|ok|hello)[\s,.!-]+(?:pacts?|packs?|pax|pax's)\b[\s,.!?-]*/i;

/**
 * Standing by, the assistant ignores everything except its name. Heard "Hey Pacts, the belt is cracked" it wakes and the rest is the
 * technician's first words; heard just "Hey Pacts" it wakes and waits. Speech recognition spells the name several ways, so a few are accepted.
 */
export function heardWakePhrase(heard: string): { woke: boolean; rest: string } {
  const match = WAKE.exec(heard);
  return match ? { woke: true, rest: heard.slice(match[0].length).trim() } : { woke: false, rest: "" };
}

/** True when the technician asked it to stand by ("stand by", "go to sleep", "pause for a minute"). */
export function isStandbyRequest(heard: string): boolean {
  return /\b(stand ?by|go to sleep|pause|hold on a (?:minute|sec))/i.test(heard) && heard.trim().split(/\s+/).length <= 8;
}

// ---------------------------------------------------------------------------------------------------------------------
// Write-up: the whole conversation turned into the report's own words (SP-11)
// ---------------------------------------------------------------------------------------------------------------------

/** The most turns the write-up reads: a long job's whole conversation, with a ceiling on what one request can cost. */
export const WRITE_UP_MAX_TURNS = 200;

/** The work needed for one check found needing work, matched by the unit's tag (or type) and the check's wording. */
export type WorkNeeded = { unit: string; item: string; note: string };

/**
 * What the write-up proposes from the whole conversation: the Summary the client reads first, the Description of work, the
 * Recommended work, and what work is needed for each check marked Needs work. Empty text means "nothing was said about it".
 */
export type WriteUp = { summary: string; description: string; recommended: string[]; workNeeded: WorkNeeded[] };

const longText = (value: unknown, max: number): string => {
  if (typeof value !== "string") return "";
  return value.replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
};

/** Reads the AI's write-up into something safe: wrong types dropped, text trimmed and cut to the editor's limits. Null with no shape. */
export function readWriteUp(raw: unknown): WriteUp | null {
  if (typeof raw !== "object" || raw === null) return null;
  const input = raw as Record<string, unknown>;
  const recommended = Array.isArray(input.recommended) ? input.recommended.map((line) => text(line, LIMITS.name)).filter((line): line is string => !!line).slice(0, LIMITS.recommended) : [];
  const workNeeded: WorkNeeded[] = [];
  if (Array.isArray(input.workNeeded)) {
    for (const entry of input.workNeeded.slice(0, LIMITS.units * 10)) {
      if (typeof entry !== "object" || entry === null) continue;
      const record = entry as Record<string, unknown>;
      const unit = text(record.unit, LIMITS.name);
      const item = text(record.item, LIMITS.name);
      const note = text(record.note, LIMITS.note);
      if (unit !== undefined && item && note) workNeeded.push({ unit, item, note });
    }
  }
  return { summary: longText(input.summary, LIMITS.summary), description: longText(input.description, LIMITS.description), recommended, workNeeded };
}

/**
 * Keeps only what the technician said: a summary, description, recommended line or work-needed note holding a number nobody said is
 * dropped (left as it was), so the write-up can never invent a reading, a size or a count.
 */
export function keepFaithfulWriteUp(writeUp: WriteUp, turns: AssistantTurn[], draft: AssistantDraft): WriteUp {
  const known = knownNumbers(turns, draft);
  const heard = (value: string) => isHeard(value, known);
  return {
    summary: heard(writeUp.summary) ? writeUp.summary : "",
    description: heard(writeUp.description) ? writeUp.description : "",
    recommended: writeUp.recommended.filter(heard),
    workNeeded: writeUp.workNeeded.filter((entry) => heard(entry.note)),
  };
}

/**
 * Lays the write-up over the draft. A written summary and description replace the running ones (the write-up read the whole
 * conversation, so it is the fuller account); a blank leaves the draft's own. Recommended lines are added once each. A work-needed
 * note fills a needs-work check only where the technician has not written one.
 */
export function applyWriteUp(draft: AssistantDraft, writeUp: WriteUp): AssistantDraft {
  const next: AssistantDraft = { ...draft, units: draft.units.map((unit) => ({ ...unit, items: unit.items.map((item) => ({ ...item })) })) };
  if (writeUp.summary !== "") next.summary = writeUp.summary;
  if (writeUp.description !== "") next.description = writeUp.description;
  const lines = next.recommended.split("\n").filter((line) => line.trim() !== "");
  for (const line of writeUp.recommended) {
    if (lines.length >= LIMITS.recommended) break;
    if (!lines.some((existing) => sameText(existing, line))) lines.push(line);
  }
  next.recommended = lines.join("\n");
  for (const entry of writeUp.workNeeded) {
    const unit = next.units.find((candidate) => sameText(candidate.tag, entry.unit)) ?? next.units.find((candidate) => sameText(candidate.type, entry.unit)) ?? (next.units.length === 1 ? next.units[0] : undefined);
    const item = unit?.items.find((candidate) => sameText(candidate.description, entry.item));
    if (item && item.result === "needs_work" && item.note.trim() === "") item.note = entry.note;
  }
  return next;
}
