import { NextResponse, type NextRequest } from "next/server";
import { getContainer } from "@/composition";
import { TECHNICAL_REPORTS_MODULE, canReport, hasModule } from "@/domain/technical-reports";

const empty = (status: number) => new Response(null, { status });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The report's PDF, opened in the browser to look at (SP-12). Anyone who may see the report: owners and admins any, a technician only
 * their own (the database returns no other). A draft is drawn from what was last saved and marked as a preview, never stored; a sent
 * report is its stored record, and opening it is written to the audit trail like a download.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return empty(404);

  const container = await getContainer();
  const member = await container.currentMember();
  if (member.status !== "member") return NextResponse.redirect(new URL("/login", request.url));
  const modules = await container.reportModules().catch(() => []);
  if (!hasModule(modules, TECHNICAL_REPORTS_MODULE) || !canReport(member.role, "view", true)) return empty(404);

  const pdf = await container.reportPreview(id);
  if (!pdf.ok) return empty(pdf.reason === "not_found" ? 404 : 503);
  if (!("isDraft" in pdf && pdf.isDraft) && !(await container.logReportExport(id))) return empty(503);

  return new Response(Buffer.from(pdf.bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${pdf.name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
