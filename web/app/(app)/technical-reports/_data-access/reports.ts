import "server-only";
import { redirect } from "next/navigation";
import { getContainer } from "@/composition";
import { nameFromEmail } from "../_components/state";
import { RETENTION_YEARS, TECHNICAL_REPORTS_MODULE, hasModule, canReport } from "@/domain/technical-reports";

/** The signed-in member and whether their organization has the module. Signed out goes to /login. */
export async function reportContext() {
  const container = await getContainer();
  const member = await container.currentMember();
  if (member.status !== "member") redirect("/login");
  const modules = await container.reportModules().catch(() => []);
  return { container, member, enabled: hasModule(modules, TECHNICAL_REPORTS_MODULE) };
}

/** The list the member may read: all of the organization's for office roles, only their own for a technician (the database filters). */
export async function loadReportList() {
  const { container, member, enabled } = await reportContext();
  if (!enabled) return { enabled: false as const };
  const reports = await container.listReports();
  return { enabled: true as const, reports, canCreate: canReport(member.role, "create", true), canManage: canReport(member.role, "redact", false), role: member.role };
}

/** One report for the editor or the detail page, or `null` when the member cannot read it (a missing and a hidden report look the same). */
export async function loadReport(id: string) {
  const { container, member, enabled } = await reportContext();
  if (!enabled) return { enabled: false as const };
  const report = await container.getReport(id);
  if (!report) return { enabled: true as const, report: null };
  const isAuthor = report.authorId === member.userId;
  const [photos, isArchived] = await Promise.all([container.listReportPhotos(id).catch(() => []), report.status === "draft" ? false : container.isReportArchived(id).catch(() => false)]);
  return { enabled: true as const, report, photos, canEdit: report.status === "draft" && canReport(member.role, "edit_draft", isAuthor), canExport: report.status !== "draft" && canReport(member.role, "export", isAuthor), canCorrect: report.status !== "draft" && canReport(member.role, "create_version", isAuthor), canEmailClient: canReport(member.role, "email_client", isAuthor), canEmail: report.status !== "draft" && canReport(member.role, "email_client", isAuthor), canDelete: report.status === "draft" && canReport(member.role, "delete_draft", isAuthor), canArchive: report.status !== "draft" && canReport(member.role, "archive", isAuthor), isArchived, memberName: nameFromEmail(member.email) };
}

/** The reports past their retention period, for an owner or admin. Anyone else, or a company without the module, gets `null`. */
export async function loadRetention() {
  const { container, member, enabled } = await reportContext();
  if (!enabled) return { enabled: false as const };
  if (!canReport(member.role, "redact", false)) return { enabled: true as const, due: null };
  const [due, years] = await Promise.all([container.reportsDue().catch(() => []), container.reportRetentionYears(member.orgId).catch(() => RETENTION_YEARS.default)]);
  return { enabled: true as const, due, years };
}

/** The company's webhook address and its latest deliveries, for an owner or admin. Anyone else, or a company without the module, gets `null`. */
export async function loadWebhook() {
  const { container, member, enabled } = await reportContext();
  if (!enabled) return { enabled: false as const };
  if (!canReport(member.role, "redact", false)) return { enabled: true as const, state: null };
  return { enabled: true as const, state: await container.reportWebhookState().catch(() => null) };
}
