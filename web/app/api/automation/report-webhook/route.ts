import type { NextRequest } from "next/server";
import { getReportWebhookContainer } from "@/composition";

const TIMESTAMP = /^[0-9]{1,12}$/;
const SIGNATURE = /^sha256=[0-9a-f]{64}$/;

// `retry` is 502: n8n waits and calls again (its retry list is 409, 500, 502, 503, 504).
const STATUS = { unauthorized: 401, malformed: 400, not_found: 404, retry: 502, unavailable: 503 } as const;

const answer = (status: number, body: Record<string, unknown>) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * n8n's signed call to deliver one report webhook. Headers of the wrong shape are refused here; the signature itself is checked
 * by the database. Answers `{ outcome }` with 200 once the delivery has its final result, or 502 when n8n should try again.
 */
export async function POST(request: NextRequest) {
  const timestamp = request.headers.get("x-sa-timestamp");
  const signature = request.headers.get("x-sa-signature");
  if (!timestamp || !signature || !TIMESTAMP.test(timestamp) || !SIGNATURE.test(signature)) return answer(401, { error: "unauthorized" });

  try {
    // The raw text: the signature covers these exact bytes.
    const body = await request.text();
    const { deliver } = await getReportWebhookContainer(request.nextUrl.origin);
    const result = await deliver({ body, timestamp, signature });
    return result.ok ? answer(200, { outcome: result.outcome }) : answer(STATUS[result.code], { error: result.code });
  } catch (error) {
    console.error("Report webhook callback failed", error);
    return answer(503, { error: "unavailable" });
  }
}
