import { describe, expect, it } from "vitest";
import { applyNameplateTo, awaitingTranscript, interviewNotes, interviewProgress, interviewTurns, interviewUnitCount, nextQuestion, withUnits, type InterviewAnswer, type InterviewQuestion } from "./offline-interview";
import { blankAssistantDraft } from "./assistant";
import { LIMITS } from "./index";

let clock = 0;
function answer(question: InterviewQuestion, extra: Partial<InterviewAnswer> = {}): InterviewAnswer {
  clock += 1;
  return { id: `a${clock}`, key: question.key, unit: question.unit, kind: question.kind, ask: question.ask, skipped: false, takenAt: clock, ...extra };
}

/** Answers every question in order, choosing `more` from the list (finish once it runs out). */
function walk(moreChoices: ("unit" | "finish")[], extra: (question: InterviewQuestion) => Partial<InterviewAnswer> = () => ({})): InterviewAnswer[] {
  const answers: InterviewAnswer[] = [];
  const choices = [...moreChoices];
  for (let guard = 0; guard < 500; guard++) {
    const question = nextQuestion(answers);
    if (!question) return answers;
    answers.push(answer(question, question.kind === "choice" ? { choice: choices.shift() ?? "finish" } : extra(question)));
  }
  throw new Error("interview never ended");
}

describe("offline interview", () => {
  it("asks about the job, then the unit, then offers another unit", () => {
    const keys: string[] = [];
    const answers: InterviewAnswer[] = [];
    for (let i = 0; i < 7; i++) {
      const question = nextQuestion(answers)!;
      keys.push(`${question.key}:${question.unit}`);
      answers.push(answer(question, question.kind === "choice" ? { choice: "finish" } : {}));
    }
    expect(keys).toEqual(["job:null", "summary:null", "unit:0", "nameplate:0", "findings:0", "readings:0", "more:0"]);
    expect(nextQuestion(answers)?.key).toBe("recommended");
  });

  it("repeats the unit questions for each unit the technician adds, then ends", () => {
    const answers = walk(["unit", "unit", "finish"]);
    expect(interviewUnitCount(answers)).toBe(3);
    expect(answers.at(-1)?.key).toBe("recommended");
    expect(nextQuestion(answers)).toBeNull();
    expect(answers.find((a) => a.key === "unit" && a.unit === 1)?.ask).toMatch(/next/);
  });

  it("stops offering units at the report's limit", () => {
    const answers = walk(Array.from({ length: LIMITS.units }, () => "unit" as const));
    expect(interviewUnitCount(answers)).toBe(LIMITS.units);
    expect(answers.filter((a) => a.key === "more")).toHaveLength(LIMITS.units - 1);
    expect(answers.at(-1)?.key).toBe("recommended");
  });

  it("counts progress and lists what still needs words", () => {
    const answers = walk(["finish"], (q) => (q.key === "readings" ? { skipped: true } : {}));
    expect(interviewProgress(answers)).toEqual({ units: 1, recorded: 5, photos: 1 });
    expect(awaitingTranscript(answers).map((a) => a.key)).toEqual(["job", "summary", "unit", "findings", "recommended"]);
  });

  it("turns the answers into a conversation, naming the unit and leaving out skipped and silent answers", () => {
    const words: Record<string, string> = { job: "Acme Tower, 100 Main", summary: "Quarterly PM", unit: "RTU 3 rooftop", findings: "", readings: "Suction 68 psi", recommended: "Replace belt" };
    const answers = walk(["finish"], (q) => (q.kind === "voice" ? { transcript: words[q.key] } : {}));
    const turns = interviewTurns(answers);
    expect(turns.filter((t) => t.role === "technician").map((t) => t.text)).toEqual(["Acme Tower, 100 Main", "Quarterly PM", "RTU 3 rooftop", "Suction 68 psi", "Replace belt"]);
    expect(turns.find((t) => t.text.startsWith("(Unit 1)"))).toBeDefined();
    expect(turns[0]!.role).toBe("assistant");
    expect(interviewNotes(answers)).toBe("Acme Tower, 100 Main\nQuarterly PM\nRTU 3 rooftop\nSuction 68 psi\nReplace belt");
  });

  it("puts a nameplate on its own unit without overwriting what was said", () => {
    const draft = { ...blankAssistantDraft(), units: [{ tag: "RTU 1", type: "", model: "Said model", serial: "", items: [] }] };
    const next = applyNameplateTo(draft, 0, { make: "Carrier", model: "48TC", serial: "SN123" });
    expect(next.units[0]).toMatchObject({ model: "Said model", serial: "SN123" });
    const second = applyNameplateTo(next, 2, { make: "Trane", model: "", serial: "" });
    expect(second.units).toHaveLength(3);
    expect(second.units[2]!.model).toBe("Trane");
    expect(applyNameplateTo(draft, LIMITS.units, { make: "X", model: "", serial: "" })).toBe(draft);
  });

  it("pads the draft with empty units only when needed", () => {
    const draft = blankAssistantDraft();
    expect(withUnits(draft, 2).units).toHaveLength(2);
    const two = withUnits(draft, 2);
    expect(withUnits(two, 1)).toBe(two);
  });
});
