import type { SpeechResult, SpeechSynthesizer } from "@/application/ports";

const SPEECH_URL = "https://tts.us.assemblyai.com/v1/speech";
const DEFAULT_VOICE = "aai-kyla";

type Options = { apiKey: string | undefined; voice?: string; fetchImpl?: typeof fetch };

function unavailable(detail: string): SpeechResult {
  console.error(`Speaking a reply failed: ${detail}`);
  return { ok: false, code: "unavailable" };
}

/** The `SpeechSynthesizer` on AssemblyAI: one request for one short reply, returned as an MP3 any phone can play. Only the reply's words are sent. */
export function assemblyAiSpeech({ apiKey, voice, fetchImpl = fetch }: Options): SpeechSynthesizer {
  return {
    async speak(text) {
      if (!apiKey) return unavailable("ASSEMBLYAI_API_KEY is not set");
      try {
        const response = await fetchImpl(SPEECH_URL, {
          method: "POST",
          headers: { authorization: apiKey, "content-type": "application/json" },
          body: JSON.stringify({ text, voice_id: voice || DEFAULT_VOICE, encoding: "mp3", stream: false }),
        });
        if (!response.ok) return unavailable(`the voice request answered ${response.status}`);
        const audio = new Uint8Array(await response.arrayBuffer());
        return audio.byteLength === 0 ? unavailable("the voice answer was empty") : { ok: true, audio, mime: "audio/mpeg" };
      } catch (cause) {
        return unavailable(cause instanceof Error ? cause.message : String(cause));
      }
    },
  };
}
