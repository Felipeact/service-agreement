import { describe, expect, test, vi } from "vitest";
import { assemblyAiTokenIssuer } from "./streaming-token";

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("assemblyAiTokenIssuer", () => {
  test("asks for a streaming pass with a capped session and sends only the key, nothing about the company", async () => {
    const fetchImpl = vi.fn(async () => reply({ token: "temp-123" }));
    const result = await assemblyAiTokenIssuer({ apiKey: "secret", fetchImpl: fetchImpl as never }).issue(1200);
    expect(result).toEqual({ ok: true, token: "temp-123", expiresInSeconds: 60, maxSessionSeconds: 1200 });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://token.assemblyai.com/v1/token");
    expect((init.headers as Record<string, string>).authorization).toBe("secret");
    expect(JSON.parse(init.body as string)).toEqual({ product: "streaming", expires_in_seconds: 60, max_session_duration_seconds: 1200 });
  });

  test("clamps the session to the vendor's allowed range", async () => {
    const fetchImpl = vi.fn(async () => reply({ token: "t" }));
    await assemblyAiTokenIssuer({ apiKey: "k", fetchImpl: fetchImpl as never }).issue(5);
    expect(JSON.parse((fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].body as string).max_session_duration_seconds).toBe(60);
  });

  test("is unavailable with no key, on a refusal, with no token, or when the network fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await assemblyAiTokenIssuer({ apiKey: undefined }).issue(60)).toEqual({ ok: false, code: "unavailable" });
    expect(await assemblyAiTokenIssuer({ apiKey: "k", fetchImpl: (async () => reply({}, 401)) as never }).issue(60)).toEqual({ ok: false, code: "unavailable" });
    expect(await assemblyAiTokenIssuer({ apiKey: "k", fetchImpl: (async () => reply({})) as never }).issue(60)).toEqual({ ok: false, code: "unavailable" });
    expect(await assemblyAiTokenIssuer({ apiKey: "k", fetchImpl: (async () => { throw new Error("down"); }) as never }).issue(60)).toEqual({ ok: false, code: "unavailable" });
  });
});
