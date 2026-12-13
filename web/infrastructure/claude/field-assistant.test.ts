import { afterEach, describe, expect, test, vi } from "vitest";
import type { ClaudeMessage } from ".";
import { ASSISTANT_PROMPT, ASSISTANT_SCHEMA, claudeFieldAssistant, requestFor } from "./field-assistant";
import { blankAssistantDraft } from "@/domain/technical-reports/assistant";

function fakeClient(answer: ClaudeMessage | Error) {
  const requests: Record<string, unknown>[] = [];
  const stream = (params: Record<string, unknown>) => ({ finalMessage: async () => { requests.push(params); if (answer instanceof Error) throw answer; return answer; } });
  return { client: { beta: { messages: { stream } } }, requests };
}
const say = (value: unknown, stop = "end_turn"): ClaudeMessage => ({ stop_reason: stop, content: [{ type: "text", text: JSON.stringify(value) }] });
const input = { draft: blankAssistantDraft(), turns: [{ role: "assistant" as const, text: "What job are you on?" }, { role: "technician" as const, text: "RTU-3 at Maple" }], missing: ["the client's name"] };

afterEach(() => vi.restoreAllMocks());

describe("claudeFieldAssistant", () => {
  test("sends the draft, what is missing and the conversation under a prompt that forbids inventing values", async () => {
    const fake = fakeClient(say({ reply: "Got it.", patch: {} }));
    const result = await claudeFieldAssistant({ apiKey: "k", client: fake.client as never }).respond(input);
    expect(result).toEqual({ ok: true, answer: { reply: "Got it.", patch: {} } });
    const request = fake.requests[0] as ReturnType<typeof requestFor>;
    expect(request.system).toBe(ASSISTANT_PROMPT);
    expect(ASSISTANT_PROMPT).toContain("Never invent or guess");
    expect(ASSISTANT_PROMPT).toContain("ONE short question");
    expect(ASSISTANT_PROMPT).toContain("Never mention prices");
    expect(request.output_config.format.schema).toBe(ASSISTANT_SCHEMA);
    expect(request.messages[0]?.role).toBe("user");
    expect(String(request.messages[0]?.content)).toContain("Still missing: the client's name");
    expect(request.messages.slice(1)).toEqual([{ role: "assistant", content: "What job are you on?" }, { role: "user", content: "RTU-3 at Maple" }]);
  });

  test("is unavailable with no key, a refusal, an answer that is not JSON, or a failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await claudeFieldAssistant({ apiKey: undefined }).respond(input)).toEqual({ ok: false, code: "unavailable" });
    expect(await claudeFieldAssistant({ apiKey: "k", client: fakeClient(say({}, "refusal")).client as never }).respond(input)).toEqual({ ok: false, code: "unavailable" });
    expect(await claudeFieldAssistant({ apiKey: "k", client: fakeClient({ stop_reason: "end_turn", content: [{ type: "text", text: "nope" }] }).client as never }).respond(input)).toEqual({ ok: false, code: "unavailable" });
    expect(await claudeFieldAssistant({ apiKey: "k", client: fakeClient(new Error("boom")).client as never }).respond(input)).toEqual({ ok: false, code: "unavailable" });
  });
});
