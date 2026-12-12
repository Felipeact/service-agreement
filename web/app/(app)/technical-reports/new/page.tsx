import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/shell/page-header";
import { canReport } from "@/domain/technical-reports";
import { ModuleOff } from "../_components/list-view";
import { ReportEditor } from "../_components/report-editor";
import { reportContext } from "../_data-access/reports";
import { loadPrefillAction, searchContractsAction } from "../_actions/contract-prefill";
import { saveReportAction } from "../_actions/save-report";
import { dictateAction } from "../_actions/dictate";
import { tidyDescriptionAction } from "../_actions/tidy-description";
import { blankValues } from "../_components/state";

export const metadata: Metadata = { title: "New technical report" };

export default async function NewTechnicalReportPage() {
  const { member, enabled } = await reportContext();
  if (!enabled) return <ModuleOff />;
  if (!canReport(member.role, "create", true)) redirect("/technical-reports");
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="New report" />
      <ReportEditor reportId={null} initial={blankValues(member.email)} save={saveReportAction} tidy={tidyDescriptionAction} dictate={dictateAction} contracts={{ search: searchContractsAction, loadPrefill: loadPrefillAction }} />
    </div>
  );
}
