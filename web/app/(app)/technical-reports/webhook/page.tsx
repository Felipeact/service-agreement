import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyPanel } from "@/components/ui/empty-panel";
import { SectionPanel } from "@/components/ui/section-panel";
import { StatusPill } from "@/components/ui/status-pill";
import { formatReportNumber } from "@/domain/technical-reports";
import { WEBHOOK_EVENT_LABEL, reportMessage } from "@/domain/technical-reports/webhook";
import { CopyBlock } from "../_components/copy-block";
import type { WebhookDeliveryOutcome } from "@/application/ports";
import { removeWebhookAction, saveWebhookAction } from "../_actions/webhook";
import { ModuleOff } from "../_components/list-view";
import { WebhookSettings } from "../_components/webhook-settings";
import { loadWebhook } from "../_data-access/reports";

export const metadata: Metadata = { title: "Webhook" };

const stamp = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Vancouver" });
const OUTCOME: Record<WebhookDeliveryOutcome, { label: string } & ({ tone: "attention" } | { stage: "completed" | "refused" })> = {
  queued: { label: "Waiting", tone: "attention" },
  delivered: { label: "Delivered", stage: "completed" },
  failed: { label: "Failed", stage: "refused" },
};

/** A sample of the real message, drawn by the same code that sends it, so the example can never drift from what is sent. */
const SAMPLE_MESSAGE = JSON.stringify(
  reportMessage({
    deliveryId: "3f1c9a2e-7b44-4c1a-9d0e-5a6b7c8d9e0f",
    attempt: 1,
    event: "report.finished",
    occurredAt: "2026-12-14T18:32:05Z",
    report: { id: "0b6f4c2d-1e3a-4f5b-8c7d-9e0a1b2c3d4e", number: 142, version: 1, status: "sent", finishedAt: "2026-12-14T18:32:05Z", confirmedAt: null },
    apiBase: "https://app.example.com",
  }),
  null,
  2,
);

/** How a receiver checks a message, in Node. It follows `verifyWebhook` in infrastructure/webhooks/signing.ts. */
const VERIFY_SAMPLE = `import { createHmac, timingSafeEqual } from "node:crypto";

// rawBody: the request body exactly as received, before JSON.parse.
export function isFromServicePacts(header, rawBody, secret) {
  const match = /^t=(\\d+),v1=([0-9a-f]{64})$/.exec(header ?? "");
  if (!match) return false;
  const seconds = Number(match[1]);
  if (Math.abs(Date.now() / 1000 - seconds) > 300) return false; // older than 5 minutes
  const expected = createHmac("sha256", secret).update(\`\${seconds}.\${rawBody}\`).digest();
  return timingSafeEqual(expected, Buffer.from(match[2], "hex"));
}

// isFromServicePacts(req.headers["service-pacts-signature"], rawBody, process.env.SERVICE_PACTS_WEBHOOK_SECRET)`;

export default async function WebhookPage() {
  const data = await loadWebhook();
  if (!data.enabled) return <ModuleOff />;
  if (data.state === null) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Webhook" />
        <EmptyPanel title="Only owners and admins manage the webhook" text="Ask an owner or admin of your company." />
      </div>
    );
  }
  const { url, deliveries } = data.state;
  const delivered = deliveries.filter((delivery) => delivery.outcome === "delivered").length;
  const failed = deliveries.filter((delivery) => delivery.outcome === "failed").length;
  const latest = deliveries[0];
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Webhook" subtitle="Tell another system when a report is finished or emailed to the client." />

      <section aria-label="Webhook status" className="grid gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1 rounded-card border border-hairline bg-surface p-4">
          <span className="text-label-sm text-ink-2">Status</span>
          <span className="flex items-center gap-2 text-[15px] font-semibold">
            <span aria-hidden="true" className={`size-2 rounded-full ${url ? "bg-pill-completed-ink" : "bg-line-strong"}`} />
            {url ? "On" : "Not set up"}
          </span>
          <span className="truncate text-label-sm text-ink-2" title={url ?? undefined}>{url ?? "Add an address below to start."}</span>
        </div>
        <div className="flex flex-col gap-1 rounded-card border border-hairline bg-surface p-4">
          <span className="text-label-sm text-ink-2">Last message</span>
          <span className="text-[15px] font-semibold">{latest ? OUTCOME[latest.outcome].label : "None yet"}</span>
          <span className="text-label-sm text-ink-2">{latest ? stamp.format(new Date(latest.createdAt)) : "Sent when a report is finished."}</span>
        </div>
        <div className="flex flex-col gap-1 rounded-card border border-hairline bg-surface p-4">
          <span className="text-label-sm text-ink-2">Latest {deliveries.length} {deliveries.length === 1 ? "message" : "messages"}</span>
          <span className="text-[15px] font-semibold tabular-nums">{delivered} delivered{failed > 0 ? `, ${failed} failed` : ""}</span>
          <span className="text-label-sm text-ink-2">A failed message was tried 6 times.</span>
        </div>
      </section>

      <SectionPanel id="webhook-address" title={url ? "Address" : "Set it up"} note="One address per company. We send a test message first and save the address only if it answers with a 2xx status. You then get a signing secret, shown once.">
        <WebhookSettings url={url} save={saveWebhookAction} remove={removeWebhookAction} />
      </SectionPanel>

      <SectionPanel id="webhook-notes" title="What your system receives" note="One POST when a report is finished (report.finished) and one when the office first emails it to the client (report.emailed). It holds no client name, address or contact.">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="flex flex-col gap-3 text-body-md text-ink-nav">
            <ol className="flex flex-col gap-3">
              <li className="flex gap-3"><Step n={1} /><span><span className="font-semibold text-ink">Check the signature.</span> The <code className="rounded bg-board px-1">Service-Pacts-Signature</code> header is <code className="rounded bg-board px-1">t=&lt;seconds&gt;,v1=&lt;hex&gt;</code>: an HMAC-SHA256 of <code className="rounded bg-board px-1">&lt;seconds&gt;.&lt;the exact body&gt;</code> with your secret. Refuse it when the time is more than 5 minutes old.</span></li>
              <li className="flex gap-3"><Step n={2} /><span><span className="font-semibold text-ink">Answer with a 2xx status</span> quickly. If you don&apos;t, we try again, up to 6 tries in all, then mark it failed below.</span></li>
              <li className="flex gap-3"><Step n={3} /><span><span className="font-semibold text-ink">Read the whole report</span> from <code className="rounded bg-board px-1">readUrl</code> with your API key. The same message can arrive twice; use <code className="rounded bg-board px-1">id</code> to skip one you already handled.</span></li>
            </ol>
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <CopyBlock label="Example message" text={SAMPLE_MESSAGE} />
            <CopyBlock label="Check the signature (Node.js)" text={VERIFY_SAMPLE} />
          </div>
        </div>
      </SectionPanel>
      {deliveries.length === 0 ? (
        <EmptyPanel title="No messages yet" text={url ? "The first one is sent when a report is finished." : "Save an address to start receiving messages."} />
      ) : (
        <SectionPanel id="webhook-deliveries" title="Latest messages" note="Newest first." flush>
          <ul className="divide-y divide-hairline">
            {deliveries.map((delivery) => {
              const outcome = OUTCOME[delivery.outcome];
              return (
                <li key={delivery.id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-body-md font-semibold">
                      {formatReportNumber(delivery.number)}{delivery.version > 1 ? ` v${delivery.version}` : ""}
                      <span className="font-normal text-ink-2"> · {WEBHOOK_EVENT_LABEL[delivery.event]}</span>
                    </span>
                    <span className="text-label-sm text-ink-2">
                      {stamp.format(new Date(delivery.createdAt))} · {delivery.attempts} {delivery.attempts === 1 ? "try" : "tries"}
                      {delivery.httpStatus ? ` · answered ${delivery.httpStatus}` : ""}
                    </span>
                    {delivery.error && delivery.outcome !== "delivered" && <span className="text-label-sm text-ink-2">{delivery.error}</span>}
                  </div>
                  <StatusPill {...outcome} />
                </li>
              );
            })}
          </ul>
        </SectionPanel>
      )}
    </div>
  );
}

/** The number of a step, in a small circle: the three things a receiver does, in order. */
function Step({ n }: { n: number }) {
  return <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-action-tint text-label-sm font-bold text-action">{n}</span>;
}
