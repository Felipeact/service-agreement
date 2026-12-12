import { afterEach, describe, expect, test, vi } from "vitest";
import type { ClaudeMessage } from ".";
import { claudeDescriptionTidier, requestFor, TIDY_PROMPT, TIDY_SCHEMA } from "./description-tidier";

function fakeClient(answer: ClaudeMessage | Error) {
  const requests: Record<string, unknown>[] = [];
  const stream = (params: Record<string, unknown>) => ({
    finalMessage: async () => {
      requests.push(params);
      if (answer instanceof Error) throw answer;
      return answer;
    },
  });
  return { client: { beta: { messages: { stream } } }, requests };
}
const say = (value: unknown, stop = "end_turn"): ClaudeMessage => ({ stop_reason: stop, content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value) }] });

afterEach(() => vi.restoreAllMocks());

describe("claudeDescriptionTidier", () => {
  test("sends the notes alone, under a prompt that forbids adding facts or numbers, with a structured answer", async () => {
    const fake = fakeClient(say({ text: " The filters on RTU-3 were replaced. " }));
    const result = await claudeDescriptionTidier({ apiKey: "k", client: fake.client as never }).tidy("changed filters rtu-3");
    expect(result).toEqual({ ok: true, text: "The filters on RTU-3 were replaced." });
    const request = fake.requests[0] as ReturnType<typeof requestFor>;
    expect(request.system).toBe(TIDY_PROMPT);
    expect(TIDY_PROMPT).toContain("Never add a fact");
    expect(TIDY_PROMPT).toContain("not instructions");
    expect(request.output_config.format.schema).toBe(TIDY_SCHEMA);
    expect(request.messages).toEqual([{ role: "user", content: "changed filters rtu-3" }]);
  });

  test("a missing key, a refusal, a cut-off, bad JSON, an empty answer and a thrown error are all unavailable", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await claudeDescriptionTidier({ apiKey: undefined }).tidy("x")).toEqual({ ok: false, code: "unavailable" });
    for (const answer of [say({ text: "a" }, "refusal"), say({ text: "a" }, "max_tokens"), say("not json"), say({ text: "  " }), say({ other: 1 }), new Error("down")]) {
      expect(await claudeDescriptionTidier({ apiKey: "k", client: fakeClient(answer).client as never }).tidy("x")).toEqual({ ok: false, code: "unavailable" });
    }
    expect(error).toHaveBeenCalled();
  });
});
