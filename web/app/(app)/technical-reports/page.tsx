import type { Metadata } from "next";
import { ModuleOff, ReportListView } from "./_components/list-view";
import { loadReportList } from "./_data-access/reports";

export const metadata: Metadata = { title: "Technical reports" };

export default async function TechnicalReportsPage() {
  const data = await loadReportList();
  if (!data.enabled) return <ModuleOff />;
  return <ReportListView reports={data.reports} canCreate={data.canCreate} canManage={data.canManage} />;
}
