import { NextResponse, type NextRequest } from "next/server";
import { getContainer } from "@/composition";
import { TECHNICAL_REPORTS_MODULE, buildReportExport, canReport, formatReportNumber, hasModule, reportCsv } from "@/domain/technical-reports";

const empty = (status: number) => new Response(null, { status });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * `?format=json` (schema 1, the default) or `?format=csv`. Owners and admins export a report that was sent; a draft, a
 * technician, an estimator and a company without the module get no file. Each export is written to the report's audit trail.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return empty(404);
  const format = request.nextUrl.searchParams.get("format") ?? "json";
  if (format !== "json" && format !== "csv") return empty(400);

  const container = await getContainer();
  const member = await container.currentMember();
  if (member.status !== "member") return NextResponse.redirect(new URL("/login", request.url));
  const modules = await container.reportModules().catch(() => []);
  if (!hasModule(modules, TECHNICAL_REPORTS_MODULE) || !canReport(member.role, "export", false)) return empty(404);

  const report = await container.getReport(id);
  if (!report || report.status === "draft") return empty(404);
  if (!(await container.logReportExport(id))) return empty(503);

  const name = `${formatReportNumber(report.number)}-v${report.version}.${format}`;
  const body = format === "json" ? `${JSON.stringify(buildReportExport(report), null, 2)}\n` : reportCsv(report);
  return new Response(body, {
    headers: {
      "Content-Type": format === "json" ? "application/json; charset=utf-8" : "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
