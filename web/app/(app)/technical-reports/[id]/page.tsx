import type { Metadata } from "next";
import { ScreenTransition } from "@/components/shell/screen-transition";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shell/page-header";
import { LinkButton } from "@/components/ui/link-button";
import { StatusPill } from "@/components/ui/status-pill";
import { SIGNOFF_MODES, STATUS_LABELS, formatReportNumber, readyToSend, type SignoffMode } from "@/domain/technical-reports";
import { createVersionAction, resendConfirmLinkAction, sendReportAction } from "../_actions/report-lifecycle";
import { redactReportAction } from "../_actions/redact";
import { RedactForm } from "../_components/redact-form";
import { removePhotoAction, uploadPhotoAction } from "../_actions/photos";
import { saveReportAction } from "../_actions/save-report";
import { dictateAction } from "../_actions/dictate";
import { tidyDescriptionAction } from "../_actions/tidy-description";
import { CorrectionButton } from "../_components/correction-button";
import { ResendLinkButton } from "../_components/resend-link-button";
import { SendPanel } from "../_components/send-panel";
import { ModuleOff } from "../_components/list-view";
import { ReportDetail } from "../_components/report-detail";
import { ReportEditor } from "../_components/report-editor";
import { valuesFromReport } from "../_components/state";
import { loadReport } from "../_data-access/reports";

export const metadata: Metadata = { title: "Field report" };

export default async function TechnicalReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const data = await loadReport(id);
  if (!data.enabled) return <ModuleOff />;
  if (!data.report) notFound();
  const { report, photos, canEdit, canCorrect, canResend, canExport } = data;
  const reasonsByMode = Object.fromEntries(SIGNOFF_MODES.map((mode) => {
    const check = readyToSend(report, mode);
    return [mode, check.ok ? [] : check.reasons];
  })) as Record<SignoffMode, string[]>;
  return (
    <ScreenTransition>
      <div className="flex flex-col gap-4">
        <PageHeader title={formatReportNumber(report.number)} badge={<StatusPill label={STATUS_LABELS[report.status]} tone={report.status === "draft" ? "attention" : "neutral"} />} subtitle={report.clientName} />
        {canEdit ? (
          <>
            <ReportEditor reportId={report.id} initial={valuesFromReport(report)} save={saveReportAction} tidy={tidyDescriptionAction} dictate={dictateAction} photos={{ items: photos, actions: { upload: uploadPhotoAction, remove: removePhotoAction } }} />
            <SendPanel reportId={report.id} reasonsByMode={reasonsByMode} send={sendReportAction} />
          </>
        ) : (
          <>
            <ReportDetail report={report} photos={photos} />
            {canExport && (
              <div className="flex flex-col gap-2 sm:flex-row">
                <LinkButton href={`/technical-reports/${report.id}/pdf`} prefetch={false}>Download PDF for your invoice</LinkButton>
                <LinkButton href={`/technical-reports/${report.id}/export?format=json`} prefetch={false}>Download JSON</LinkButton>
                <LinkButton href={`/technical-reports/${report.id}/export?format=csv`} prefetch={false}>Download CSV</LinkButton>
              </div>
            )}
            {canResend && <ResendLinkButton reportId={report.id} resend={resendConfirmLinkAction} />}
            {canExport && <RedactForm reportId={report.id} redact={redactReportAction} />}
            {canCorrect && <CorrectionButton reportId={report.id} authorName={data.memberName} createVersion={createVersionAction} />}
          </>
        )}
      </div>
    </ScreenTransition>
  );
}
