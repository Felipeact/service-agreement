import { NextResponse, type NextRequest } from "next/server";
import { getContainer } from "@/composition";
import { TECHNICAL_REPORTS_MODULE, canReport, hasModule } from "@/domain/technical-reports";

const empty = (status: number) => new Response(null, { status });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The PDF of a sent report. Owners and admins only, like the other exports. The first request draws and stores it; later ones return
 * the stored file after its fingerprint is checked. Each download is written to the report's audit trail first.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return empty(404);

  const container = await getContainer();
  const member = await container.currentMember();
  if (member.status !== "member") return NextResponse.redirect(new URL("/login", request.url));
  const modules = await container.reportModules().catch(() => []);
  if (!hasModule(modules, TECHNICAL_REPORTS_MODULE) || !canReport(member.role, "export", false)) return empty(404);

  const pdf = await container.reportPdf(id);
  if (!pdf.ok) return empty(pdf.reason === "not_found" ? 404 : 503);
  if (!(await container.logReportExport(id))) return empty(503);

  return new Response(Buffer.from(pdf.bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${pdf.name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
