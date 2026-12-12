import type { DictationAudio, TranscribeResult, Transcriber } from "@/application/ports";

const BASE = "https://api.assemblyai.com";
const POLL_MS = 1500;
const MAX_POLLS = 40;

type Options = {
  apiKey: string | undefined;
  /** Optional model name; left out of the request when not set so the vendor's default applies. */
  speechModel?: string;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
};

function unavailable(detail: string): TranscribeResult {
  console.error(`Transcribing a dictation failed: ${detail}`);
  return { ok: false, code: "unavailable" };
}

/**
 * The `Transcriber` on AssemblyAI: upload the audio, ask for a transcript, wait for it, read the text, then delete the transcript
 * so the vendor does not keep the technician's words. Only the audio is sent; no client, site or company data.
 */
export function assemblyAiTranscriber({ apiKey, speechModel, fetchImpl = fetch, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) }: Options): Transcriber {
  return {
    async transcribe(audio: DictationAudio): Promise<TranscribeResult> {
      if (!apiKey) return unavailable("ASSEMBLYAI_API_KEY is not set");
      const headers = { authorization: apiKey };
      let transcriptId: string | null = null;
      try {
        const upload = await fetchImpl(`${BASE}/v2/upload`, { method: "POST", headers: { ...headers, "content-type": "application/octet-stream" }, body: audio.bytes as unknown as BodyInit });
        if (!upload.ok) return unavailable(`upload answered ${upload.status}`);
        const uploadUrl = ((await upload.json()) as { upload_url?: unknown }).upload_url;
        if (typeof uploadUrl !== "string") return unavailable("upload gave no url");

        const created = await fetchImpl(`${BASE}/v2/transcript`, {
          method: "POST",
          headers: { ...headers, "content-type": "application/json" },
          body: JSON.stringify({ audio_url: uploadUrl, language_detection: true, ...(speechModel ? { speech_model: speechModel } : {}) }),
        });
        if (!created.ok) return unavailable(`transcript request answered ${created.status}`);
        transcriptId = ((await created.json()) as { id?: unknown }).id as string | null;
        if (typeof transcriptId !== "string") return unavailable("transcript request gave no id");

        for (let attempt = 0; attempt < MAX_POLLS; attempt += 1) {
          const poll = await fetchImpl(`${BASE}/v2/transcript/${transcriptId}`, { headers });
          if (!poll.ok) return unavailable(`poll answered ${poll.status}`);
          const body = (await poll.json()) as { status?: string; text?: string | null; error?: string };
          if (body.status === "error") return unavailable(body.error ?? "the vendor reported an error");
          if (body.status === "completed") {
            const text = (body.text ?? "").trim();
            return text === "" ? { ok: false, code: "no_speech" } : { ok: true, text };
          }
          await sleep(POLL_MS);
        }
        return unavailable("timed out waiting for the transcript");
      } catch (cause) {
        return unavailable(cause instanceof Error ? cause.message : String(cause));
      } finally {
        // Best effort: ask the vendor to forget the transcript. A failure here never changes the result.
        if (transcriptId) await fetchImpl(`${BASE}/v2/transcript/${transcriptId}`, { method: "DELETE", headers }).catch(() => undefined);
      }
    },
  };
}
