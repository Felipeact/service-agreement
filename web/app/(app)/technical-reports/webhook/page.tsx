import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyPanel } from "@/components/ui/empty-panel";
import { LinkButton } from "@/components/ui/link-button";
import { SectionPanel } from "@/components/ui/section-panel";
import { StatusPill } from "@/components/ui/status-pill";
import { formatReportNumber } from "@/domain/technical-reports";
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
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Webhook" subtitle="Tell another system when a client confirms a report." action={<LinkButton href="/technical-reports">Back to reports</LinkButton>} />
      <SectionPanel id="webhook-address" title="Address" note="One address per company. We send a test message first, and save the address only if it answers with a 2xx status.">
        <WebhookSettings url={url} save={saveWebhookAction} remove={removeWebhookAction} />
      </SectionPanel>
      <SectionPanel id="webhook-notes" title="What your system receives">
        <div className="flex flex-col gap-2 text-[13px] text-ink-2 sm:max-w-xl">
          <p>One POST with a JSON body when a client confirms a report: the report number, its version, its status, when it was confirmed, and the address to read the whole report through the API with your API key. It holds no client name, address or contact.</p>
          <p>Check the <code>Service-Pacts-Signature</code> header, <code>t=&lt;seconds&gt;,v1=&lt;hex&gt;</code>: the hex is an HMAC-SHA256 of <code>&lt;seconds&gt;.&lt;the exact body&gt;</code> with your signing secret. Refuse a message when the time is more than 5 minutes old.</p>
          <p>Answer with a 2xx status. If you don&apos;t, we try again, up to 6 tries in all, then show the delivery as failed below.</p>
        </div>
      </SectionPanel>
      {deliveries.length === 0 ? (
        <EmptyPanel title="No messages yet" text={url ? "The first one is sent when a client confirms a report." : "Save an address to start receiving messages."} />
      ) : (
        <SectionPanel id="webhook-deliveries" title="Latest messages" flush>
          <ul className="divide-y divide-hairline">
            {deliveries.map((delivery) => {
              const outcome = OUTCOME[delivery.outcome];
              return (
                <li key={delivery.id} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[14px] font-semibold">{formatReportNumber(delivery.number)}{delivery.version > 1 ? ` v${delivery.version}` : ""}</span>
                    <span className="text-[12px] text-ink-2">
                      {stamp.format(new Date(delivery.createdAt))} · {delivery.attempts} {delivery.attempts === 1 ? "try" : "tries"}
                      {delivery.httpStatus ? ` · answered ${delivery.httpStatus}` : ""}
                    </span>
                    {delivery.error && delivery.outcome !== "delivered" && <span className="text-[12px] text-ink-2">{delivery.error}</span>}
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
