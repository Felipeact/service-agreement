import type { AssistantTokenIssuer, AssistantTokenResult } from "@/application/ports";

const TOKEN_URL = "https://token.assemblyai.com/v1/token";
/** How long the phone has to open the connection with the pass. It does not limit the session. */
const REDEEM_SECONDS = 60;

type Options = { apiKey: string | undefined; fetchImpl?: typeof fetch };

function unavailable(detail: string): AssistantTokenResult {
  console.error(`Issuing a live speech pass failed: ${detail}`);
  return { ok: false, code: "unavailable" };
}

/**
 * The `AssistantTokenIssuer` on AssemblyAI: asks for a one-use-window pass whose session is capped, so the phone can open the live
 * speech connection without ever holding the company's key. Nothing about the company or the technician is sent.
 */
export function assemblyAiTokenIssuer({ apiKey, fetchImpl = fetch }: Options): AssistantTokenIssuer {
  return {
    async issue(maxSessionSeconds) {
      if (!apiKey) return unavailable("ASSEMBLYAI_API_KEY is not set");
      try {
        const response = await fetchImpl(TOKEN_URL, {
          method: "POST",
          headers: { authorization: apiKey, "content-type": "application/json" },
          body: JSON.stringify({ product: "streaming", expires_in_seconds: REDEEM_SECONDS, max_session_duration_seconds: Math.min(10_800, Math.max(60, maxSessionSeconds)) }),
        });
        if (!response.ok) return unavailable(`the token request answered ${response.status}`);
        const body = (await response.json()) as { token?: unknown };
        if (typeof body.token !== "string" || body.token === "") return unavailable("the answer had no token");
        return { ok: true, token: body.token, expiresInSeconds: REDEEM_SECONDS, maxSessionSeconds };
      } catch (cause) {
        return unavailable(cause instanceof Error ? cause.message : String(cause));
      }
    },
  };
}
