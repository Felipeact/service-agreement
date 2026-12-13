import { describe, expect, test, vi } from "vitest";
import { assemblyAiSpeech } from "./speech";

describe("assemblyAiSpeech", () => {
  test("sends only the words, asks for a whole MP3, and returns the audio bytes", async () => {
    const fetchImpl = vi.fn(async () => new Response(new Uint8Array([1, 2, 3]), { status: 200 }));
    const result = await assemblyAiSpeech({ apiKey: "secret", fetchImpl: fetchImpl as never }).speak("What job are you on?");
    expect(result).toEqual({ ok: true, audio: new Uint8Array([1, 2, 3]), mime: "audio/mpeg" });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://tts.us.assemblyai.com/v1/speech");
    expect(JSON.parse(init.body as string)).toEqual({ text: "What job are you on?", voice_id: "aai-kyla", encoding: "mp3", stream: false });
  });

  test("uses the voice it was given", async () => {
    const fetchImpl = vi.fn(async () => new Response(new Uint8Array([1])));
    await assemblyAiSpeech({ apiKey: "k", voice: "aai-arno", fetchImpl: fetchImpl as never }).speak("Hi");
    expect(JSON.parse((fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].body as string).voice_id).toBe("aai-arno");
  });

  test("is unavailable with no key, on a refusal, on empty audio, or when the network fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await assemblyAiSpeech({ apiKey: undefined }).speak("Hi")).toEqual({ ok: false, code: "unavailable" });
    expect(await assemblyAiSpeech({ apiKey: "k", fetchImpl: (async () => new Response("no", { status: 422 })) as never }).speak("Hi")).toEqual({ ok: false, code: "unavailable" });
    expect(await assemblyAiSpeech({ apiKey: "k", fetchImpl: (async () => new Response(new Uint8Array())) as never }).speak("Hi")).toEqual({ ok: false, code: "unavailable" });
    expect(await assemblyAiSpeech({ apiKey: "k", fetchImpl: (async () => { throw new Error("down"); }) as never }).speak("Hi")).toEqual({ ok: false, code: "unavailable" });
  });
});
