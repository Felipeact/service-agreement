import { describe, expect, test, vi } from "vitest";
import { makeChunker, makeResampler, parseStreamMessage, streamUrl } from "./assistant-stream";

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

/** Feeds audio through one resampler in 128-sample blocks, the size the audio tap hands over, and joins what comes out. */
function inBlocks(input: Float32Array, inRate: number): Int16Array {
  const resample = makeResampler(inRate);
  const parts: Int16Array[] = [];
  for (let start = 0; start < input.length; start += 128) parts.push(resample(input.subarray(start, start + 128)));
  const out = new Int16Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

const tone = (rate: number, seconds: number, hz: number) => new Float32Array(Math.round(rate * seconds)).map((_, index) => Math.sin((2 * Math.PI * hz * index) / rate) * 0.5);

/** Times the signal crosses zero going up: one per cycle of a tone. */
function upCrossings(samples: Int16Array): number {
  let count = 0;
  for (let index = 1; index < samples.length; index += 1) if ((samples[index - 1] ?? 0) < 0 && (samples[index] ?? 0) >= 0) count += 1;
  return count;
}

describe("makeResampler", () => {
  test("scales to 16 bits and clips what is out of range", () => {
    expect([...makeResampler(16_000)(new Float32Array([0, 1, -1, 2, -2]))]).toEqual([0, 32767, -32768, 32767, -32768]);
  });

  test("averages down from a faster microphone", () => {
    const out = makeResampler(48_000)(new Float32Array([0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
    expect(out).toHaveLength(2);
    expect(out[0]).toBe(Math.floor(0.5 * 0x7fff));
  });

  test("passes 16 kHz Bluetooth call audio through sample for sample", () => {
    const input = new Float32Array(1600).map((_, index) => Math.sin(index / 10) * 0.5);
    const out = inBlocks(input, 16_000);
    expect(out).toHaveLength(1600);
    expect(out[10]).toBe(Math.trunc(Math.sin(1) * 0.5 * 0x7fff));
  });

  test("stretches 8 kHz call audio up to 16 kHz instead of sending it at double speed", () => {
    const out = makeResampler(8_000)(new Float32Array([0, 0.5, 1, 0.5]));
    expect([...out.slice(0, 5)]).toEqual([0, Math.trunc(0.25 * 0x7fff), Math.trunc(0.5 * 0x7fff), Math.trunc(0.75 * 0x7fff), 32767]);
  });

  test.each([8_000, 16_000, 24_000, 44_100, 48_000])("loses no audio at the block edges: one second at %i Hz becomes one second at 16 kHz", (rate) => {
    const out = inBlocks(new Float32Array(rate), rate);
    // Only the last sample or two wait for the next block.
    expect(out.length).toBeGreaterThanOrEqual(15_998);
    expect(out.length).toBeLessThanOrEqual(16_000);
  });

  test.each([8_000, 44_100, 48_000])("keeps a 1 kHz tone at 1 kHz from %i Hz", (rate) => {
    const out = inBlocks(tone(rate, 1, 1_000), rate);
    expect(Math.abs(upCrossings(out) - 1_000)).toBeLessThanOrEqual(1);
  });

  test("gives the same audio whether it arrives in blocks or all at once", () => {
    const input = tone(48_000, 0.5, 440);
    expect([...inBlocks(input, 48_000)]).toEqual([...makeResampler(48_000)(input)]);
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
