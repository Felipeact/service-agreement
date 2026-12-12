import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shell/page-header";
import { StatusPill } from "@/components/ui/status-pill";
import { STATUS_LABELS, formatReportNumber } from "@/domain/technical-reports";
import { saveReportAction } from "../_actions/save-report";
import { ModuleOff } from "../_components/list-view";
import { ReportDetail } from "../_components/report-detail";
import { ReportEditor } from "../_components/report-editor";
import { valuesFromReport } from "../_components/state";
import { loadReport } from "../_data-access/reports";

export const metadata: Metadata = { title: "Technical report" };

export default async function TechnicalReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const data = await loadReport(id);
  if (!data.enabled) return <ModuleOff />;
  if (!data.report) notFound();
  const { report, canEdit } = data;
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={formatReportNumber(report.number)} badge={<StatusPill label={STATUS_LABELS[report.status]} tone={report.status === "draft" ? "attention" : "neutral"} />} subtitle={report.clientName} />
      {canEdit ? <ReportEditor reportId={report.id} initial={valuesFromReport(report)} save={saveReportAction} /> : <ReportDetail report={report} />}
    </div>
  );
}
