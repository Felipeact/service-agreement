import { describe, expect, it, vi } from "vitest";
import { assemblyAiTranscriber } from "./transcriber";

const audio = { bytes: new Uint8Array([1, 2, 3]), mime: "audio/webm" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const noWait = async () => undefined;

function run(responses: Response[], options: { apiKey?: string | undefined } = { apiKey: "k" }) {
  const fetchImpl = vi.fn(async () => responses.shift() ?? json({}, 500));
  const transcriber = assemblyAiTranscriber({ apiKey: options.apiKey, fetchImpl: fetchImpl as unknown as typeof fetch, sleep: noWait });
  return { fetchImpl, transcriber };
}

describe("assemblyAiTranscriber", () => {
  it("uploads, requests, waits, returns the text, and then deletes the transcript", async () => {
    const { fetchImpl, transcriber } = run([json({ upload_url: "u" }), json({ id: "t1" }), json({ status: "processing" }), json({ status: "completed", text: " Changed the filters. " }), json({})]);
    expect(await transcriber.transcribe(audio)).toEqual({ ok: true, text: "Changed the filters." });
    const calls = fetchImpl.mock.calls as unknown as [string, RequestInit | undefined][];
    expect(calls.map(([url, init]) => `${init?.method ?? "GET"} ${url.replace("https://api.assemblyai.com", "")}`)).toEqual([
      "POST /v2/upload", "POST /v2/transcript", "GET /v2/transcript/t1", "GET /v2/transcript/t1", "DELETE /v2/transcript/t1",
    ]);
    expect(JSON.parse(calls[1]![1]!.body as string)).toEqual({ audio_url: "u", language_detection: true });
  });

  it("says there was no speech when the text is empty", async () => {
    const { transcriber } = run([json({ upload_url: "u" }), json({ id: "t1" }), json({ status: "completed", text: "" }), json({})]);
    expect(await transcriber.transcribe(audio)).toEqual({ ok: false, code: "no_speech" });
  });

  it("is unavailable with no key, on a vendor error, on a refused call, and on a network failure, without throwing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await run([], { apiKey: undefined }).transcriber.transcribe(audio)).toEqual({ ok: false, code: "unavailable" });
    expect(await run([json({ upload_url: "u" }), json({ id: "t" }), json({ status: "error", error: "bad" }), json({})]).transcriber.transcribe(audio)).toEqual({ ok: false, code: "unavailable" });
    expect(await run([json({}, 401)]).transcriber.transcribe(audio)).toEqual({ ok: false, code: "unavailable" });
    const failing = assemblyAiTranscriber({ apiKey: "k", fetchImpl: (async () => { throw new TypeError("network"); }) as unknown as typeof fetch, sleep: noWait });
    expect(await failing.transcribe(audio)).toEqual({ ok: false, code: "unavailable" });
  });
});
