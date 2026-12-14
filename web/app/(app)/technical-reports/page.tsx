import type { Metadata } from "next";
import { parseReportFilter } from "@/domain/technical-reports/list";
import { ModuleOff, ReportListView } from "./_components/list-view";
import { loadReportList } from "./_data-access/reports";

export const metadata: Metadata = { title: "Technical reports" };

/** `?status=`, `?q=`, `?kind=` and `?author=` narrow the list; anything not valid is ignored. */
export default async function TechnicalReportsPage({ searchParams }: PageProps<"/technical-reports">) {
  const filter = parseReportFilter(await searchParams);
  const data = await loadReportList();
  if (!data.enabled) return <ModuleOff />;
  return <ReportListView reports={data.reports} filter={filter} canCreate={data.canCreate} canManage={data.canManage} />;
}
