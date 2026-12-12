import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyPanel } from "@/components/ui/empty-panel";
import { LinkButton } from "@/components/ui/link-button";
import { SectionPanel } from "@/components/ui/section-panel";
import { formatReportNumber } from "@/domain/technical-reports";
import { redactReportAction } from "../_actions/redact";
import { ModuleOff } from "../_components/list-view";
import { RedactForm } from "../_components/redact-form";
import { loadRetention } from "../_data-access/reports";

export const metadata: Metadata = { title: "Data retention" };

const date = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "UTC" });

export default async function RetentionPage() {
  const data = await loadRetention();
  if (!data.enabled) return <ModuleOff />;
  if (data.due === null) {
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="Data retention" />
        <EmptyPanel title="Only owners and admins manage data retention" text="Ask an owner or admin of your company." />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Data retention" subtitle="Sent reports older than your retention period (7 years unless changed) that still hold a client contact's personal data." action={<LinkButton href="/technical-reports">Back to reports</LinkButton>} />
      {data.due.length === 0 ? (
        <EmptyPanel title="Nothing is due" text="No sent report is past its retention period. You can also remove personal data from any sent report on its own page." />
      ) : (
        <SectionPanel id="retention-due" title="Past the retention period" note="Removing personal data keeps the report's work, checklist and photos exactly as sent." flush>
          <ul className="divide-y divide-hairline">
            {data.due.map((report) => (
              <li key={report.id} className="flex flex-col gap-3 px-4 py-4 sm:px-5">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[14px] font-semibold">{formatReportNumber(report.number)}{report.version > 1 ? ` v${report.version}` : ""} · {report.clientName}</span>
                  <span className="text-[12px] text-ink-2">Sent {date.format(new Date(report.sentAt))}</span>
                </div>
                <RedactForm reportId={report.id} redact={redactReportAction} defaultReason="Past the retention period" />
              </li>
            ))}
          </ul>
        </SectionPanel>
      )}
    </div>
  );
}
