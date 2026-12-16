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
 * Turns the microphone's blocks into 16-bit audio at the rate the speech service wants, one block at a time. It keeps its place
 * between blocks (the audio tap hands over 128 samples at a time), so no audio is lost to rounding at the block edges: before this,
 * a 48 kHz phone mic lost about 1.6% of every block. A phone usually records faster (44.1 or 48 kHz), so samples are averaged down.
 * A Bluetooth headset or a pair of glasses on a call-quality link can make the audio run at 16 kHz (passed through) or 8 kHz
 * (stretched up by drawing straight lines between samples), so the service never hears audio at the wrong speed.
 * One resampler per audio context: its rate does not change when the microphone does.
 */
export function makeResampler(inRate: number, outRate: number = STREAM_SAMPLE_RATE): (block: Float32Array) => Int16Array {
  // How many input samples make one output sample.
  const step = inRate > 0 ? inRate / outRate : 1;
  // Input not used up yet, and where the next output sample starts within it.
  let pending = new Float32Array(0);
  let position = 0;
  return (block) => {
    const input = new Float32Array(pending.length + block.length);
    input.set(pending);
    input.set(block, pending.length);
    const out: number[] = [];
    if (step >= 1) {
      while (position + step <= input.length) {
        const start = Math.floor(position);
        const end = Math.floor(position + step);
        let sum = 0;
        for (let at = start; at < end; at += 1) sum += input[at] ?? 0;
        out.push(end > start ? sum / (end - start) : (input[start] ?? 0));
        position += step;
      }
    } else {
      while (Math.floor(position) + 1 < input.length) {
        const before = Math.floor(position);
        const weight = position - before;
        out.push((input[before] ?? 0) * (1 - weight) + (input[before + 1] ?? 0) * weight);
        position += step;
      }
    }
    const used = Math.floor(position);
    pending = input.slice(used);
    position -= used;
    const pcm = new Int16Array(out.length);
    for (let index = 0; index < out.length; index += 1) {
      const sample = Math.max(-1, Math.min(1, out[index] ?? 0));
      pcm[index] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    }
    return pcm;
  };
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
