import { afterEach, describe, expect, test, vi } from "vitest";
import type { ClaudeMessage } from ".";
import { NAMEPLATE_PROMPT, claudeNameplateReader, requestFor } from "./nameplate-reader";

function fakeClient(answer: ClaudeMessage | Error) {
  const requests: Record<string, unknown>[] = [];
  const stream = (params: Record<string, unknown>) => ({ finalMessage: async () => { requests.push(params); if (answer instanceof Error) throw answer; return answer; } });
  return { client: { beta: { messages: { stream } } }, requests };
}
const photo = { mime: "image/jpeg" as const, base64: "AAAA" };

afterEach(() => vi.restoreAllMocks());

describe("claudeNameplateReader", () => {
  test("sends one picture under a prompt that forbids guessing", async () => {
    const fake = fakeClient({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify({ make: "Carrier", model: "48T", serial: null }) }] });
    expect(await claudeNameplateReader({ apiKey: "k", client: fake.client as never }).read(photo)).toEqual({ ok: true, answer: { make: "Carrier", model: "48T", serial: null } });
    const request = fake.requests[0] as ReturnType<typeof requestFor>;
    expect(request.system).toBe(NAMEPLATE_PROMPT);
    expect(NAMEPLATE_PROMPT).toContain("Never guess");
    expect(request.messages[0]?.content[0]).toEqual({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: "AAAA" } });
  });

  test("is unavailable with no key or a failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await claudeNameplateReader({ apiKey: undefined }).read(photo)).toEqual({ ok: false, code: "unavailable" });
    expect(await claudeNameplateReader({ apiKey: "k", client: fakeClient(new Error("boom")).client as never }).read(photo)).toEqual({ ok: false, code: "unavailable" });
  });
});
