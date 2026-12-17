/**
 * Offline Pacts (SP-8). A phone browser cannot turn speech into text or run the AI without signal, so with no signal the assistant runs
 * a fixed interview instead: it asks each question in the phone's own voice and records the answer as audio on the phone. When signal
 * returns, the answers are transcribed and handed to the live assistant as one conversation, which proposes the draft under the same
 * rules as a live session (no number the technician never said). Pure: no browser, no storage.
 */
import { ASSISTANT_MAX_TURN_CHARS, ASSISTANT_MAX_TURNS, ASSISTANT_NAME, type AssistantDraft, type AssistantTurn, type Nameplate } from "./assistant";
import { LIMITS } from "./index";

/** What each question is about. `unit` questions repeat for every unit; `more` is a tap choice, not a spoken answer. */
export type InterviewKey = "job" | "summary" | "unit" | "nameplate" | "findings" | "readings" | "more" | "recommended";

/** How the technician answers: by voice (recorded), with a photo, or by tapping a choice. */
export type InterviewAnswerKind = "voice" | "photo" | "choice";

export type InterviewQuestion = {
  key: InterviewKey;
  /** The position of the unit the question is about, or null for a question about the whole job. */
  unit: number | null;
  kind: InterviewAnswerKind;
  /** What Pacts says, in the phone's own voice. */
  ask: string;
};

/** The choice after each unit: another unit, or wrap up. */
export type MoreChoice = "unit" | "finish";

/**
 * One answer as kept on the phone. A voice answer's audio is kept beside it in storage, by `id`; a photo answer's picture is kept with
 * the session photos under the same `id`. `skipped` answers were passed over. `transcript` is filled in once signal returns.
 */
export type InterviewAnswer = {
  id: string;
  key: InterviewKey;
  unit: number | null;
  kind: InterviewAnswerKind;
  ask: string;
  skipped: boolean;
  choice?: MoreChoice;
  transcript?: string;
  takenAt: number;
};

export const OFFLINE_INTRO = `No signal, so I'll ask and record your answers, and fill in the report when you're back online.`;
export const OFFLINE_DONE = "That's everything. I'll fill in the report when you're back online. Nothing has been sent.";

const UNIT_QUESTIONS: { key: InterviewKey; kind: InterviewAnswerKind; first: string; next: string }[] = [
  { key: "unit", kind: "voice", first: "Which unit are you on? Say its tag and type, like RTU 3, rooftop unit.", next: "Which unit is next? Say its tag and type." },
  { key: "nameplate", kind: "photo", first: "Take a photo of the nameplate, or tap Skip.", next: "Take a photo of this unit's nameplate, or tap Skip." },
  { key: "findings", kind: "voice", first: "What did you check, and what did you find?", next: "What did you check on this one, and what did you find?" },
  { key: "readings", kind: "voice", first: "Any readings or measurements? Say them slowly, or tap Skip.", next: "Any readings on this one? Say them slowly, or tap Skip." },
];

const MORE_ASK = "Is there another unit? Tap Another unit, or Finish.";

/** The questions asked so far and the next one, worked out from the answers: a unit's questions repeat while the technician adds units. */
export function interviewQuestions(answers: InterviewAnswer[]): InterviewQuestion[] {
  const questions: InterviewQuestion[] = [
    { key: "job", unit: null, kind: "voice", ask: `${OFFLINE_INTRO} First, which client and site are you at?` },
    { key: "summary", unit: null, kind: "voice", ask: "What was the job? Maintenance, a repair, or something else, in a few words." },
  ];
  let isFinishing = false;
  for (let unit = 0; unit < LIMITS.units; unit++) {
    for (const question of UNIT_QUESTIONS) questions.push({ key: question.key, unit, kind: question.kind, ask: unit === 0 ? question.first : question.next });
    // The report holds only so many units: after the last one there is nothing to choose, the interview wraps up.
    if (unit === LIMITS.units - 1) {
      isFinishing = true;
      break;
    }
    questions.push({ key: "more", unit, kind: "choice", ask: MORE_ASK });
    const more = answers.find((answer) => answer.key === "more" && answer.unit === unit);
    if (more?.choice === "unit") continue;
    isFinishing = more?.choice === "finish";
    break;
  }
  if (isFinishing) questions.push({ key: "recommended", unit: null, kind: "voice", ask: "Last one. Any work you'd recommend to the client?" });
  return questions;
}

const sameQuestion = (question: InterviewQuestion, answer: InterviewAnswer) => question.key === answer.key && question.unit === answer.unit;

/** The question to ask now, or null when the interview is over. */
export function nextQuestion(answers: InterviewAnswer[]): InterviewQuestion | null {
  return interviewQuestions(answers).find((question) => !answers.some((answer) => sameQuestion(question, answer))) ?? null;
}

/** How far along the interview is, for the screen: the units started and the voice answers recorded. */
export function interviewProgress(answers: InterviewAnswer[]): { units: number; recorded: number; photos: number } {
  const units = new Set(answers.filter((answer) => answer.unit !== null).map((answer) => answer.unit)).size;
  return {
    units,
    recorded: answers.filter((answer) => answer.kind === "voice" && !answer.skipped).length,
    photos: answers.filter((answer) => answer.kind === "photo" && !answer.skipped).length,
  };
}

/** Voice answers that still need their words: recorded, not skipped, not yet transcribed. */
export function awaitingTranscript(answers: InterviewAnswer[]): InterviewAnswer[] {
  return answers.filter((answer) => answer.kind === "voice" && !answer.skipped && answer.transcript === undefined);
}

/**
 * The offline interview as a conversation the live assistant can read: each question Pacts asked, then what the technician said. Unit
 * questions name the unit, so the assistant keeps each answer on the right unit. Skipped and silent answers are left out. The words are
 * cut to the live assistant's limits, keeping the first turns, which carry the client and the job.
 */
export function interviewTurns(answers: InterviewAnswer[]): AssistantTurn[] {
  const turns: AssistantTurn[] = [];
  for (const answer of answers) {
    const text = answer.transcript?.trim() ?? "";
    if (answer.kind !== "voice" || answer.skipped || text === "") continue;
    const ask = answer.unit === null ? answer.ask : `(Unit ${answer.unit + 1}) ${answer.ask}`;
    turns.push({ role: "assistant", text: ask.slice(0, ASSISTANT_MAX_TURN_CHARS) }, { role: "technician", text: text.slice(0, ASSISTANT_MAX_TURN_CHARS) });
  }
  return turns.slice(0, ASSISTANT_MAX_TURNS * 2);
}

/** The technician's own words, one answer a line, for the description when the assistant cannot make a draft: nothing said is lost. */
export function interviewNotes(answers: InterviewAnswer[]): string {
  return interviewTurns(answers).filter((turn) => turn.role === "technician").map((turn) => turn.text).join("\n").slice(0, LIMITS.description);
}

/** How many units the interview went through, so the draft has a unit for every nameplate and photo even when the AI merged some. */
export function interviewUnitCount(answers: InterviewAnswer[]): number {
  return answers.reduce((count, answer) => (answer.unit === null ? count : Math.max(count, answer.unit + 1)), 0);
}

const blankUnit = () => ({ tag: "", type: "", model: "", serial: "", items: [] });

/** Pads the draft with empty units so every unit of the interview has a place, up to the report's limit. */
export function withUnits(draft: AssistantDraft, count: number): AssistantDraft {
  const target = Math.min(count, LIMITS.units);
  if (draft.units.length >= target) return draft;
  return { ...draft, units: [...draft.units, ...Array.from({ length: target - draft.units.length }, blankUnit)] };
}

/**
 * Lays a nameplate read after the fact over the unit it was taken for. Only fields that were read are written, and only into an empty
 * field: what the technician said wins over what the AI read from a picture.
 */
export function applyNameplateTo(draft: AssistantDraft, unit: number, plate: Nameplate): AssistantDraft {
  if (unit < 0 || unit >= LIMITS.units) return draft;
  const padded = withUnits(draft, unit + 1);
  const units = padded.units.map((current, index) => {
    if (index !== unit) return current;
    const model = [plate.make, plate.model].filter(Boolean).join(" ").slice(0, 120);
    return { ...current, model: current.model || model, serial: current.serial || plate.serial };
  });
  return { ...padded, units };
}

/** Said when the screen first opens with no signal. Kept beside the other words Pacts says, so the name is in one place. */
export const OFFLINE_TITLE = `${ASSISTANT_NAME} offline`;
