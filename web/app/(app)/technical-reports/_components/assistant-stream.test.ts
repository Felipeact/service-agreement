import { describe, expect, test, vi } from "vitest";
import { floatToPcm16, makeChunker, parseStreamMessage, streamUrl } from "./assistant-stream";

describe("streamUrl", () => {
  test("asks for 16 kHz 16-bit audio on the voice-agent model and carries the pass, never a key", () => {
    const url = new URL(streamUrl("temp token"));
    expect(url.origin + url.pathname).toBe("wss://streaming.assemblyai.com/v3/ws");
    expect(url.searchParams.get("sample_rate")).toBe("16000");
    expect(url.searchParams.get("encoding")).toBe("pcm_s16le");
    expect(url.searchParams.get("speech_model")).toBe("assemblyai-stt-3-7-realtime-agent");
    expect(url.searchParams.get("token")).toBe("temp token");
  });
});

describe("parseStreamMessage", () => {
  test("reads the messages the page cares about", () => {
    expect(parseStreamMessage(JSON.stringify({ type: "Begin", id: "x" }))).toEqual({ type: "begin" });
    expect(parseStreamMessage(JSON.stringify({ type: "SpeechStarted" }))).toEqual({ type: "speech_started" });
    expect(parseStreamMessage(JSON.stringify({ type: "Turn", transcript: " the belt is cracked ", end_of_turn: false }))).toEqual({ type: "turn", text: "the belt is cracked", isEnd: false });
    expect(parseStreamMessage(JSON.stringify({ type: "Turn", transcript: "Done.", end_of_turn: true }))).toEqual({ type: "turn", text: "Done.", isEnd: true });
    expect(parseStreamMessage(JSON.stringify({ type: "Termination" }))).toEqual({ type: "ended" });
    expect(parseStreamMessage(JSON.stringify({ type: "Error", error: "bad" }))).toEqual({ type: "error", message: "bad" });
  });

  test("ignores what it does not know, binary data and broken text", () => {
    expect(parseStreamMessage(JSON.stringify({ type: "Heartbeat" }))).toBeNull();
    expect(parseStreamMessage(JSON.stringify({ type: "Turn" }))).toBeNull();
    expect(parseStreamMessage("not json")).toBeNull();
    expect(parseStreamMessage(new ArrayBuffer(4))).toBeNull();
  });
});

describe("floatToPcm16", () => {
  test("scales to 16 bits and clips what is out of range", () => {
    expect([...floatToPcm16(new Float32Array([0, 1, -1, 2, -2]), 16_000)]).toEqual([0, 32767, -32768, 32767, -32768]);
  });

  test("averages down from a faster microphone", () => {
    const out = floatToPcm16(new Float32Array([0.5, 0.5, 0.5, 0.5, 0.5, 0.5]), 48_000);
    expect(out).toHaveLength(2);
    expect(out[0]).toBe(Math.floor(0.5 * 0x7fff));
  });

  test("passes 16 kHz Bluetooth call audio through sample for sample", () => {
    const input = new Float32Array(1600).map((_, index) => Math.sin(index / 10) * 0.5);
    const out = floatToPcm16(input, 16_000);
    expect(out).toHaveLength(1600);
    expect(out[10]).toBe(Math.trunc(Math.sin(1) * 0.5 * 0x7fff));
  });

  test("stretches 8 kHz call audio up to 16 kHz instead of sending it at double speed", () => {
    const out = floatToPcm16(new Float32Array([0, 0.5, 1, 0.5]), 8_000);
    expect(out).toHaveLength(8);
    expect([...out.slice(0, 5)]).toEqual([0, Math.trunc(0.25 * 0x7fff), Math.trunc(0.5 * 0x7fff), Math.trunc(0.75 * 0x7fff), 32767]);
    // 100 ms at 8 kHz becomes 100 ms at 16 kHz.
    expect(floatToPcm16(new Float32Array(800), 8_000)).toHaveLength(1600);
  });
});

describe("makeChunker", () => {
  test("sends whole chunks and keeps the rest for the next block", () => {
    const send = vi.fn();
    const push = makeChunker(4, send);
    push(new Int16Array([1, 2, 3]));
    expect(send).not.toHaveBeenCalled();
    push(new Int16Array([4, 5, 6, 7, 8, 9]));
    expect(send.mock.calls.map(([chunk]) => [...chunk])).toEqual([[1, 2, 3, 4], [5, 6, 7, 8]]);
    push(new Int16Array([10, 11, 12]));
    expect(send.mock.calls.at(-1)?.[0] && [...send.mock.calls.at(-1)![0]]).toEqual([9, 10, 11, 12]);
  });
});
