import { NextResponse, type NextRequest } from "next/server";
import { getContainer } from "@/composition";
import { TECHNICAL_REPORTS_MODULE, canReport, hasModule } from "@/domain/technical-reports";
import { filterReports, parseReportFilter, reportListCsv } from "@/domain/technical-reports/list";

const empty = (status: number) => new Response(null, { status });

/**
 * The reports list as a CSV, with the same filters as the page (status, search, type, technician, dates; every page, not one).
 * Owners and admins only, like the other exports. Summary columns only: no client contact and no checklist; a report's own CSV has those.
 */
export async function GET(request: NextRequest) {
  const container = await getContainer();
  const member = await container.currentMember();
  if (member.status !== "member") return NextResponse.redirect(new URL("/login", request.url));
  const modules = await container.reportModules().catch(() => []);
  if (!hasModule(modules, TECHNICAL_REPORTS_MODULE) || !canReport(member.role, "export", false)) return empty(404);

  const filter = parseReportFilter(Object.fromEntries(request.nextUrl.searchParams));
  const reports = await container.listReports().catch(() => null);
  if (!reports) return empty(503);
  const day = new Date().toISOString().slice(0, 10);
  return new Response(reportListCsv(filterReports(reports, filter)), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="field-reports-${day}.csv"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
