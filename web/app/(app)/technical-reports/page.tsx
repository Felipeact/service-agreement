import type { Metadata } from "next";
import { ScreenTransition } from "@/components/shell/screen-transition";
import { parseReportFilter } from "@/domain/technical-reports/list";
import { ModuleOff, ReportListView } from "./_components/list-view";
import { loadReportList } from "./_data-access/reports";

export const metadata: Metadata = { title: "Field Reports" };

/** `?status=`, `?q=`, `?kind=`, `?author=`, `?from=`, `?to=` narrow the list and `?page=` pages it; anything not valid is ignored. */
export default async function TechnicalReportsPage({ searchParams }: PageProps<"/technical-reports">) {
  const filter = parseReportFilter(await searchParams);
  const data = await loadReportList();
  if (!data.enabled) return <ModuleOff />;
  // Today in the company's calendar (the same day the database uses for its counts), for this month's totals.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Vancouver" }).format(new Date());
  return (
    <ScreenTransition>
      <ReportListView reports={data.reports} filter={filter} canCreate={data.canCreate} canManage={data.canManage} today={today} />
    </ScreenTransition>
  );
}
