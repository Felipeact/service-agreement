/** Helpers for the live conversation: the speech connection's address and messages, and the microphone's audio. Pure, so they can be tested. */

export const STREAM_SAMPLE_RATE = 16_000;
const STREAM_HOST = "wss://streaming.assemblyai.com/v3/ws";

/** The live speech address for a pass. The pass travels in the address because a browser cannot set headers on a WebSocket. */
export function streamUrl(token: string): string {
  const params = new URLSearchParams({ sample_rate: String(STREAM_SAMPLE_RATE), encoding: "pcm_s16le", speech_model: "assemblyai-stt-3-7-realtime-agent", token });
  return `${STREAM_HOST}?${params.toString()}`;
}

export type StreamEvent =
  | { type: "begin" }
  | { type: "speech_started" }
  | { type: "turn"; text: string; isEnd: boolean }
  | { type: "ended" }
  | { type: "error"; message: string };

/** Reads one message from the speech connection. Anything it does not know is ignored. */
export function parseStreamMessage(raw: unknown): StreamEvent | null {
  if (typeof raw !== "string") return null;
  let message: Record<string, unknown>;
  try {
    message = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return null;
  }
  switch (message.type) {
    case "Begin":
      return { type: "begin" };
    case "SpeechStarted":
      return { type: "speech_started" };
    case "Turn":
      return typeof message.transcript === "string" ? { type: "turn", text: message.transcript.trim(), isEnd: message.end_of_turn === true } : null;
    case "Termination":
      return { type: "ended" };
    case "Error":
      return { type: "error", message: typeof message.error === "string" ? message.error : "The connection failed." };
    default:
      return null;
  }
}

/**
 * Turns the microphone's samples into 16-bit audio at the rate the speech service wants. A phone usually records faster (44.1 or
 * 48 kHz), so blocks are averaged down. A Bluetooth headset or a pair of glasses on a call-quality link can make the audio run at
 * 16 kHz (passed through) or 8 kHz (stretched up by drawing straight lines between samples), so the service never hears audio at
 * the wrong speed.
 */
export function floatToPcm16(input: Float32Array, inRate: number, outRate: number = STREAM_SAMPLE_RATE): Int16Array {
  const toPcm = (value: number) => {
    const sample = Math.max(-1, Math.min(1, value));
    return sample < 0 ? sample * 0x8000 : sample * 0x7fff;
  };
  if (inRate > 0 && inRate < outRate) {
    const step = inRate / outRate;
    const length = Math.floor(input.length / step);
    const out = new Int16Array(length);
    for (let index = 0; index < length; index += 1) {
      const at = index * step;
      const before = Math.floor(at);
      const after = Math.min(input.length - 1, before + 1);
      const weight = at - before;
      out[index] = toPcm((input[before] ?? 0) * (1 - weight) + (input[after] ?? 0) * weight);
    }
    return out;
  }
  const ratio = Math.max(1, inRate / outRate);
  const length = Math.floor(input.length / ratio);
  const out = new Int16Array(length);
  for (let index = 0; index < length; index += 1) {
    const start = Math.floor(index * ratio);
    const end = Math.min(input.length, Math.floor((index + 1) * ratio));
    let sum = 0;
    for (let at = start; at < end; at += 1) sum += input[at] ?? 0;
    out[index] = toPcm(end > start ? sum / (end - start) : 0);
  }
  return out;
}

/** Joins small blocks into chunks of about 100 ms, the size the speech service likes. */
export function makeChunker(sampleCount: number, send: (chunk: Int16Array) => void) {
  let buffer = new Int16Array(0);
  return (block: Int16Array) => {
    const joined = new Int16Array(buffer.length + block.length);
    joined.set(buffer);
    joined.set(block, buffer.length);
    let offset = 0;
    while (joined.length - offset >= sampleCount) {
      send(joined.slice(offset, offset + sampleCount));
      offset += sampleCount;
    }
    buffer = joined.slice(offset);
  };
}
