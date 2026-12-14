import { zipSync } from "fflate";
import { NextResponse, type NextRequest } from "next/server";
import { getContainer } from "@/composition";
import { TECHNICAL_REPORTS_MODULE, canReport, hasModule } from "@/domain/technical-reports";
import { parseBulkIds } from "@/domain/technical-reports/list";

const empty = (status: number) => new Response(null, { status });

/**
 * Several sent reports' PDFs in one zip (`?ids=` comma-separated, at most 25). Owners and admins only, like a single PDF. Each PDF goes
 * through the same use case as `/[id]/pdf` (drawn and stored on first request, fingerprint checked after) and is written to its report's
 * audit trail before it is added. Drafts and reports that cannot be read are left out; a zip with none of them is a 404.
 */
export async function GET(request: NextRequest) {
  const ids = parseBulkIds(request.nextUrl.searchParams.get("ids"));
  if (!ids) return empty(400);

  const container = await getContainer();
  const member = await container.currentMember();
  if (member.status !== "member") return NextResponse.redirect(new URL("/login", request.url));
  const modules = await container.reportModules().catch(() => []);
  if (!hasModule(modules, TECHNICAL_REPORTS_MODULE) || !canReport(member.role, "export", false)) return empty(404);

  const files: Record<string, Uint8Array> = {};
  // One at a time: each PDF may be drawn for the first time, and the audit write must come before its bytes are handed out.
  for (const id of ids) {
    const pdf = await container.reportPdf(id);
    if (!pdf.ok) continue;
    if (!(await container.logReportExport(id))) continue;
    let name = pdf.name;
    for (let copy = 2; name in files; copy += 1) name = pdf.name.replace(/\.pdf$/i, ` (${copy}).pdf`);
    files[name] = pdf.bytes;
  }
  if (Object.keys(files).length === 0) return empty(404);

  const zip = zipSync(files, { level: 0 }); // PDFs are already compressed
  const day = new Date().toISOString().slice(0, 10);
  return new Response(Buffer.from(zip), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="field-reports-${day}.zip"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
