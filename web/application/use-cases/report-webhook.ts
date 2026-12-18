import type { CallbackFailure, PortalTokens, ReportFailure, ReportWebhookCallbacks, ReportWebhookStore, SignedCallback, WebhookDeliveryOutcome, WebhookSender } from "@/application/ports";
import { WEBHOOK_TEST_EVENT, isAcceptedStatus, reportMessage, testMessage, validateWebhookUrl } from "@/domain/technical-reports/webhook";

/** The pieces a message needs that are not pure: the clock, a new secret, and the signed headers. */
type Signing = {
  nowSeconds(): number;
  newSecret(): string;
  headers(secret: string, seconds: number, body: string, event: string, deliveryId: string): Record<string, string>;
};

export type ConfigureWebhookResult = { success: true; url: string; secret: string } | { success: false; message: string };

const FAILURE_TEXT: Record<ReportFailure, string> = {
  forbidden: "Only an owner or admin can change the webhook.",
  not_found: "Field Reports is not switched on for your company.",
  locked: "The webhook can't be changed right now.",
  invalid: "That address was refused.",
  unavailable: "The webhook could not be saved. Try again in a moment.",
};

/** What a person is told about a send that did not work, from what the sender reports. Never the receiver's own words. */
export function describeSendFailure(result: { ok: boolean; status?: number | null; error?: string }): string {
  if (result.ok && typeof result.status === "number") return `The address answered ${result.status}. It must answer with a 2xx status.`;
  return result.error ?? "The receiver could not be reached.";
}

/**
 * Saves a company's webhook address. The address is checked, a test message goes to it signed with the new secret, and only
 * when the receiver accepts it is the secret sealed and stored. The secret comes back once, for the person to copy.
 */
export function makeConfigureReportWebhook(deps: { store: ReportWebhookStore; sender: WebhookSender; tokens: Pick<PortalTokens, "seal">; signing: Signing }) {
  return async function configure(input: unknown): Promise<ConfigureWebhookResult> {
    const checked = validateWebhookUrl(input);
    if (!checked.ok) return { success: false, message: checked.reason };
    const state = await deps.store.state();
    if (!state) return { success: false, message: FAILURE_TEXT.forbidden };

    const secret = deps.signing.newSecret();
    const body = JSON.stringify(testMessage());
    const sent = await deps.sender.post({ url: checked.url, headers: deps.signing.headers(secret, deps.signing.nowSeconds(), body, WEBHOOK_TEST_EVENT, "test"), body });
    if (!sent.ok || !isAcceptedStatus(sent.status)) {
      return { success: false, message: `We sent a test message and it did not work. ${describeSendFailure(sent)} Nothing was saved.` };
    }

    let sealed: string;
    try {
      sealed = deps.tokens.seal(secret);
    } catch {
      return { success: false, message: FAILURE_TEXT.unavailable };
    }
    const saved = await deps.store.save(checked.url, sealed);
    if (!saved.ok) return { success: false, message: FAILURE_TEXT[saved.reason] };
    return { success: true, url: checked.url, secret };
  };
}

export type DeliverResult =
  | { ok: true; outcome: WebhookDeliveryOutcome | "removed" }
  | { ok: false; code: CallbackFailure | "unavailable" | "retry" };

/**
 * One try at one delivery, for n8n's signed call. Claims it, sends the signed message, records how it went. A failed try
 * answers `retry` so n8n waits and calls again; the database ends the tries after the sixth and says so in its answer.
 */
export function makeDeliverReportWebhook(deps: { callbacks: ReportWebhookCallbacks; sender: WebhookSender; tokens: Pick<PortalTokens, "unseal">; signing: Pick<Signing, "nowSeconds" | "headers">; apiBase: string }) {
  return async function deliver(call: SignedCallback): Promise<DeliverResult> {
    const claimed = await deps.callbacks.claim(call);
    if (!claimed.ok) return claimed;
    const claim = claimed.claim;
    if (claim.state === "removed") return { ok: true, outcome: "removed" };
    if (claim.state === "done") return { ok: true, outcome: claim.outcome };

    let secret: string;
    try {
      secret = deps.tokens.unseal(claim.secretSealed);
    } catch {
      // The key changed or the value is damaged: the owner has to save the address again. Nothing is sent.
      console.error("Report webhook secret could not be opened", claim.deliveryId);
      return finish(deps, call, { ok: false, httpStatus: null, error: "The saved secret could not be read. Save the address again." });
    }
    const body = JSON.stringify(reportMessage({ deliveryId: claim.deliveryId, attempt: claim.attempt, event: claim.event, occurredAt: claim.occurredAt, report: claim.report, apiBase: deps.apiBase }));
    const sent = await deps.sender.post({ url: claim.url, headers: deps.signing.headers(secret, deps.signing.nowSeconds(), body, claim.event, claim.deliveryId), body });
    if (sent.ok && isAcceptedStatus(sent.status)) return finish(deps, call, { ok: true, httpStatus: sent.status, error: null });
    return finish(deps, call, { ok: false, httpStatus: sent.status, error: sent.ok ? `The receiver answered ${sent.status}.` : sent.error });
  };
}

async function finish(deps: { callbacks: ReportWebhookCallbacks }, call: SignedCallback, result: { ok: boolean; httpStatus: number | null; error: string | null }): Promise<DeliverResult> {
  const recorded = await deps.callbacks.complete(call, result);
  if (!recorded.ok) return recorded;
  return recorded.outcome === "queued" ? { ok: false, code: "retry" } : { ok: true, outcome: recorded.outcome };
}
