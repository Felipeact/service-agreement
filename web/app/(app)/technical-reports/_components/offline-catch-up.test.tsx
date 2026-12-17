// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { InterviewAnswer } from "@/domain/technical-reports/offline-interview";
import { blankAssistantDraft } from "@/domain/technical-reports/assistant";
import { OfflineCatchUp } from "./offline-catch-up";
import { blankValues } from "./state";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }));

let stored: InterviewAnswer[] = [];
const transcripts = new Map<string, string>();
const clearInterview = vi.fn(async () => { stored = []; });
vi.mock("@/lib/offline-interview-store", () => ({
  listAnswers: async () => stored.map((answer) => ({ ...answer, ...(transcripts.has(answer.id) ? { transcript: transcripts.get(answer.id) } : {}) })),
  readAudio: async () => new Blob(["audio"], { type: "audio/webm" }),
  saveTranscript: async (answer: InterviewAnswer, text: string) => { transcripts.set(answer.id, text); return true; },
  clearInterview: () => clearInterview(),
}));
vi.mock("@/lib/session-photos", () => ({ listSessionPhotos: async () => [{ id: "p1", unit: 0, blob: new Blob(["jpeg"], { type: "image/jpeg" }), takenAt: 3 }] }));
vi.mock("./assistant-session", () => ({
  TYPING_HREF: "/technical-reports/new?by=typing",
  toEditorValues: (blank: object, draft: object) => ({ ...blank, ...draft }),
}));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const voice = (id: string, key: InterviewAnswer["key"], unit: number | null, takenAt: number): InterviewAnswer => ({ id, key, unit, kind: "voice", ask: `Q ${key}`, skipped: false, takenAt });

let container: HTMLDivElement;
let root: Root;
const dictate = vi.fn(async (form: FormData) => ({ success: true as const, text: `said ${(form.get("audio") as File).name}` }));
const turn = vi.fn(async () => ({ success: true as const, reply: "ok", draft: { ...blankAssistantDraft(), clientName: "Acme", units: [{ tag: "RTU 1", type: "", model: "", serial: "", items: [] }] } }));
const readPlate = vi.fn(async () => ({ success: true as const, make: "Carrier", model: "48TC", serial: "SN9" }));

const mount = async () => {
  await act(async () => root.render(createElement(OfflineCatchUp, { blank: blankValues("tech@example.com"), dictate, turn, readPlate })));
  await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
};
const button = (label: string) => [...container.querySelectorAll("button")].find((item) => item.textContent?.trim() === label) as HTMLButtonElement | undefined;
const press = (label: string) => act(async () => {
  button(label)!.click();
  for (let i = 0; i < 10; i++) await new Promise((resolve) => setTimeout(resolve, 0));
});

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  window.localStorage.clear();
  transcripts.clear();
  vi.clearAllMocks();
  stored = [voice("a1", "job", null, 1), voice("a2", "unit", 0, 2), { id: "p1", key: "nameplate", unit: 0, kind: "photo", ask: "Q plate", skipped: false, takenAt: 3 }, { ...voice("a3", "readings", 0, 4), skipped: true }];
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("OfflineCatchUp", () => {
  test("shows nothing when the phone holds no offline answers", async () => {
    stored = [];
    await mount();
    expect(container.textContent).toBe("");
  });

  test("transcribes each recorded answer, builds the draft, reads the nameplate and opens the editor", async () => {
    await mount();
    expect(container.textContent).toContain("2 answers and 1 photo");
    await press("Fill in the report");
    expect(dictate).toHaveBeenCalledTimes(2);
    expect(turn).toHaveBeenCalledWith(expect.objectContaining({ turns: [
      { role: "assistant", text: "Q job" }, { role: "technician", text: "said answer.webm" },
      { role: "assistant", text: "(Unit 1) Q unit" }, { role: "technician", text: "said answer.webm" },
    ] }));
    expect(readPlate).toHaveBeenCalledTimes(1);
    const saved = JSON.parse(window.localStorage.getItem("sp-report-draft:new")!);
    expect(saved.values.clientName).toBe("Acme");
    expect(saved.values.units[0]).toMatchObject({ tag: "RTU 1", model: "Carrier 48TC", serial: "SN9" });
    expect(clearInterview).toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith("/technical-reports/new?by=typing");
  });

  test("stops and keeps everything when transcription fails, and never transcribes an answer twice", async () => {
    dictate.mockResolvedValueOnce({ success: true, text: "first" }).mockResolvedValueOnce({ success: false, message: "Dictation is not available right now." } as never);
    await mount();
    await press("Fill in the report");
    expect(container.textContent).toContain("Your answers are still on this phone");
    expect(turn).not.toHaveBeenCalled();
    expect(clearInterview).not.toHaveBeenCalled();
    await press("Fill in the report");
    expect(dictate).toHaveBeenCalledTimes(3);
    expect(turn).toHaveBeenCalled();
  });

  test("keeps the technician's words when the assistant cannot make a draft", async () => {
    turn.mockResolvedValueOnce({ success: false, message: "down" } as never);
    await mount();
    await press("Fill in the report");
    const saved = JSON.parse(window.localStorage.getItem("sp-report-draft:new")!);
    expect(saved.values.description).toBe("said answer.webm\nsaid answer.webm");
  });
});
