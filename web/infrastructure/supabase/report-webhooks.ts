import type { SupabaseClient } from "@supabase/supabase-js";
import type { CallbackFailure, ReportFailure, ReportWebhookCallbacks, ReportWebhookState, ReportWebhookStore, WebhookClaim, WebhookDelivery, WebhookDeliveryOutcome } from "@/application/ports";
import { isRecord } from "@/domain/guards";
import { webhookEventOf } from "@/domain/technical-reports/webhook";

const FAILURES: Record<string, CallbackFailure> = { "42501": "unauthorized", "22023": "malformed", P0002: "not_found" };
const OUTCOMES: WebhookDeliveryOutcome[] = ["queued", "delivered", "failed"];

const text = (value: unknown): string | null => (typeof value === "string" ? value : null);
const number = (value: unknown): number | null => (typeof value === "number" ? value : null);
const outcome = (value: unknown): WebhookDeliveryOutcome => (OUTCOMES.includes(value as WebhookDeliveryOutcome) ? (value as WebhookDeliveryOutcome) : "queued");

function toDelivery(raw: unknown): WebhookDelivery | null {
  if (!isRecord(raw) || typeof raw.id !== "string" || typeof raw.reportId !== "string") return null;
  return {
    id: raw.id, reportId: raw.reportId, event: webhookEventOf(raw.event), number: number(raw.number) ?? 0, version: number(raw.version) ?? 1, outcome: outcome(raw.outcome),
    attempts: number(raw.attempts) ?? 0, httpStatus: number(raw.httpStatus), error: text(raw.error), createdAt: text(raw.createdAt) ?? "", finishedAt: text(raw.finishedAt),
  };
}

function failure(error: { code?: string }): ReportFailure {
  if (error.code === "42501") return "forbidden";
  if (error.code === "23514" || error.code === "22023") return "invalid";
  return "unavailable";
}

/** The `ReportWebhookStore` on the three owner/admin functions. They check the role and the module themselves. */
export function supabaseReportWebhookStore(client: SupabaseClient): ReportWebhookStore {
  return {
    async state(): Promise<ReportWebhookState | null> {
      const { data, error } = await client.rpc("report_webhook_state");
      if (error) {
        if (error.code === "42501") return null;
        throw new Error(`Supabase error ${error.code}: ${error.message}`);
      }
      if (!isRecord(data)) return null;
      return { url: text(data.url), deliveries: (Array.isArray(data.deliveries) ? data.deliveries : []).map(toDelivery).filter((item): item is WebhookDelivery => item !== null) };
    },

    async save(url, sealedSecret) {
      const { error } = await client.rpc("set_report_webhook", { p_url: url, p_secret_sealed: sealedSecret });
      return error ? { ok: false, reason: failure(error) } : { ok: true };
    },

    async clear() {
      const { error } = await client.rpc("clear_report_webhook");
      return error ? { ok: false, reason: failure(error) } : { ok: true };
    },
  };
}

function toClaim(raw: unknown): WebhookClaim | null {
  if (!isRecord(raw)) return null;
  if (raw.state === "removed") return { state: "removed" };
  if (raw.state === "done") return { state: "done", outcome: outcome(raw.outcome) };
  const report = isRecord(raw.report) ? raw.report : null;
  if (raw.state !== "send" || !report || typeof raw.url !== "string" || typeof raw.secretSealed !== "string" || typeof raw.deliveryId !== "string" || typeof report.id !== "string") return null;
  return {
    state: "send", deliveryId: raw.deliveryId, url: raw.url, secretSealed: raw.secretSealed, attempt: number(raw.attempt) ?? 1,
    // Before migration 20261218100000 the claim had no event: every delivery then was a confirmation.
    event: webhookEventOf(raw.event), occurredAt: text(raw.occurredAt) ?? text(report.confirmedAt) ?? "",
    report: { id: report.id, number: number(report.number) ?? 0, version: number(report.version) ?? 1, status: text(report.status) ?? "sent", finishedAt: text(report.finishedAt), confirmedAt: text(report.confirmedAt) },
  };
}

/** The signed callbacks (`report_webhook_claim`, `report_webhook_complete`). The database verifies the signature; no secret is read here. */
export function supabaseReportWebhookCallbacks(client: SupabaseClient): ReportWebhookCallbacks {
  return {
    async claim(callback) {
      const { data, error } = await client.rpc("report_webhook_claim", { p_body: callback.body, p_timestamp: callback.timestamp, p_signature: callback.signature });
      if (error) {
        const code = FAILURES[error.code];
        if (code) return { ok: false, code };
        throw new Error(`Supabase error ${error.code}: ${error.message}`);
      }
      const claim = toClaim(data);
      if (!claim) throw new Error("report_webhook_claim returned an unexpected answer");
      return { ok: true, claim };
    },

    async complete(callback, result) {
      const { data, error } = await client.rpc("report_webhook_complete", {
        p_body: callback.body, p_timestamp: callback.timestamp, p_signature: callback.signature,
        p_result: { ok: result.ok, httpStatus: result.httpStatus, error: result.error },
      });
      if (error) {
        const code = FAILURES[error.code];
        if (code) return { ok: false, code };
        throw new Error(`Supabase error ${error.code}: ${error.message}`);
      }
      if (!isRecord(data)) throw new Error("report_webhook_complete returned an unexpected answer");
      return { ok: true, outcome: outcome(data.outcome), attempts: number(data.attempts) ?? 0 };
    },
  };
}
