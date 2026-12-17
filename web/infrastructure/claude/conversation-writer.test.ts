import { afterEach, describe, expect, test, vi } from "vitest";
import type { ClaudeMessage } from ".";
import { WRITE_UP_PROMPT, WRITE_UP_SCHEMA, claudeConversationWriter, writeUpRequestFor } from "./conversation-writer";
import { blankAssistantDraft } from "@/domain/technical-reports/assistant";

function fakeClient(answer: ClaudeMessage | Error) {
  const requests: Record<string, unknown>[] = [];
  const stream = (params: Record<string, unknown>) => ({ finalMessage: async () => { requests.push(params); if (answer instanceof Error) throw answer; return answer; } });
  return { client: { beta: { messages: { stream } } }, requests };
}
const say = (value: unknown, stop = "end_turn"): ClaudeMessage => ({ stop_reason: stop, content: [{ type: "text", text: JSON.stringify(value) }] });
const input = { draft: blankAssistantDraft(), turns: [{ role: "assistant" as const, text: "What job are you on?" }, { role: "technician" as const, text: "RTU-3 at Maple, belt is cracked" }] };

afterEach(() => vi.restoreAllMocks());

describe("claudeConversationWriter", () => {
  test("sends the draft and the whole conversation as one message under a prompt that forbids inventing values", async () => {
    const answer = { summary: "s", description: "d", recommended: [], workNeeded: [] };
    const fake = fakeClient(say(answer));
    expect(await claudeConversationWriter({ apiKey: "k", client: fake.client as never }).writeUp(input)).toEqual({ ok: true, answer });
    const request = fake.requests[0] as ReturnType<typeof writeUpRequestFor>;
    expect(request.system).toBe(WRITE_UP_PROMPT);
    expect(WRITE_UP_PROMPT).toContain("Never invent or guess");
    expect(WRITE_UP_PROMPT).toContain("Never mention prices");
    expect(request.output_config.format.schema).toBe(WRITE_UP_SCHEMA);
    expect(request.messages).toHaveLength(1);
    expect(String(request.messages[0]?.content)).toContain("Technician: RTU-3 at Maple, belt is cracked");
    expect(String(request.messages[0]?.content)).toContain("Assistant: What job are you on?");
  });

  test("is unavailable with no key, a refusal, an answer that is not JSON, or a failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await claudeConversationWriter({ apiKey: undefined }).writeUp(input)).toEqual({ ok: false, code: "unavailable" });
    expect(await claudeConversationWriter({ apiKey: "k", client: fakeClient(say({}, "refusal")).client as never }).writeUp(input)).toEqual({ ok: false, code: "unavailable" });
    expect(await claudeConversationWriter({ apiKey: "k", client: fakeClient({ stop_reason: "end_turn", content: [{ type: "text", text: "nope" }] }).client as never }).writeUp(input)).toEqual({ ok: false, code: "unavailable" });
    expect(await claudeConversationWriter({ apiKey: "k", client: fakeClient(new Error("boom")).client as never }).writeUp(input)).toEqual({ ok: false, code: "unavailable" });
  });
});
