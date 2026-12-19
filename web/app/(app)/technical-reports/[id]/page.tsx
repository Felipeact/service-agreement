import type { Metadata } from "next";
import { ScreenTransition } from "@/components/shell/screen-transition";
import { notFound } from "next/navigation";
import { Crumbs, PageHeader } from "@/components/shell/page-header";
import { LinkButton } from "@/components/ui/link-button";
import { KIND_LABELS, STATUS_LABELS, formatReportNumber, readyToSend } from "@/domain/technical-reports";
import { createVersionAction, emailReportAction, sendReportAction } from "../_actions/report-lifecycle";
import { EmailAgain } from "../_components/email-again";
import { redactReportAction } from "../_actions/redact";
import { RedactForm } from "../_components/redact-form";
import { removePhotoAction, uploadPhotoAction } from "../_actions/photos";
import { saveReportAction } from "../_actions/save-report";
import { dictateAction } from "../_actions/dictate";
import { tidyDescriptionAction } from "../_actions/tidy-description";
import { CorrectionButton } from "../_components/correction-button";
import { SendPanel } from "../_components/send-panel";
import { ShelfButton } from "../_components/shelf-button";
import { archiveReportAction, deleteDraftAction, restoreReportAction } from "../_actions/shelf";
import { ModuleOff } from "../_components/list-view";
import { ReportDetail } from "../_components/report-detail";
import { ReportEditor } from "../_components/report-editor";
import { DraftSummary } from "../_components/draft-summary";
import { valuesFromReport } from "../_components/state";
import { loadReport } from "../_data-access/reports";

export const metadata: Metadata = { title: "Field report" };

/**
 * One report. A draft opens with the editor and the send panel on a desktop; on a phone it opens as a summary with Edit and Finish report
 * pinned at the bottom, each opening its own screen (`?view=edit`, `?view=send`), as in the approved mockup (SP-10).
 */
export default async function TechnicalReportPage({ params, searchParams }: PageProps<"/technical-reports/[id]">) {
  const { id } = await params;
  const { view } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const data = await loadReport(id);
  if (!data.enabled) return <ModuleOff />;
  if (!data.report) notFound();
  const { report, photos, canEdit, canCorrect, canExport, canEmail, canEmailClient, canDelete, canArchive, isArchived } = data;
  const check = readyToSend(report, "none");
  return (
    <ScreenTransition>
      <div className="flex flex-col gap-6">
        <PageHeader
          crumbs={<Crumbs trail={[{ href: "/technical-reports", label: "Reports" }]} current={formatReportNumber(report.number)} />}
          title={report.clientName || formatReportNumber(report.number)}
          subtitle={`${formatReportNumber(report.number)} · ${KIND_LABELS[report.kind]} · ${isArchived ? "Archived" : STATUS_LABELS[report.status]}`}
          badge={<span className={`pill ${isArchived ? "gray" : report.status === "draft" ? "warn" : "ok"}`}>{isArchived ? "Archived" : STATUS_LABELS[report.status]}</span>}
        />
        {canEdit ? (
          <>
            {view !== "edit" && view !== "send" && <div className="lg:hidden"><DraftSummary report={report} photos={photos} /></div>}
            <div className={view === "edit" ? "" : "max-lg:hidden"}>
              <ReportEditor reportId={report.id} initial={valuesFromReport(report)} save={saveReportAction} tidy={tidyDescriptionAction} dictate={dictateAction} photos={{ items: photos, actions: { upload: uploadPhotoAction, remove: removePhotoAction } }} />
            </div>
            <div className={view === "send" ? "" : "max-lg:hidden"}>
              <SendPanel reportId={report.id} clientEmail={report.clientEmail} reasons={check.ok ? [] : check.reasons} canEmailClient={canEmailClient} send={sendReportAction} />
            </div>
            {canDelete && <div className={view === "send" ? "" : "max-lg:hidden"}><ShelfButton reportId={report.id} action="delete" run={deleteDraftAction} /></div>}
          </>
        ) : (
          <>
            <ReportDetail report={report} photos={photos} />
            <div className="flex">
              <LinkButton href={`/technical-reports/${report.id}/preview`} prefetch={false} target="_blank" rel="noopener" variant="primary">View PDF</LinkButton>
            </div>
            {canExport && (
              <div className="flex flex-col gap-2 sm:flex-row">
                <LinkButton href={`/technical-reports/${report.id}/pdf`} prefetch={false}>Download PDF for your invoice</LinkButton>
                <LinkButton href={`/technical-reports/${report.id}/export?format=json`} prefetch={false}>Download JSON</LinkButton>
                <LinkButton href={`/technical-reports/${report.id}/export?format=csv`} prefetch={false}>Download CSV</LinkButton>
              </div>
            )}
            {canEmail && <EmailAgain reportId={report.id} clientEmail={report.clientEmail} email={emailReportAction} />}
            {canExport && <RedactForm reportId={report.id} redact={redactReportAction} />}
            {canArchive && <ShelfButton reportId={report.id} action={isArchived ? "restore" : "archive"} run={isArchived ? restoreReportAction : archiveReportAction} />}
            {canCorrect && <CorrectionButton reportId={report.id} authorName={data.memberName} createVersion={createVersionAction} />}
          </>
        )}
      </div>
    </ScreenTransition>
  );
}
