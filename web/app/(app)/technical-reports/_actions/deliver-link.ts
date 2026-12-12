import "server-only";
import type { Container } from "@/composition";
import { issueReportToken } from "@/application/report-link";
import { linkBase } from "../../link-base";
import { confirmLinkEmail } from "./confirm-email";
import { formatReportNumber } from "@/domain/technical-reports";

export type DeliverResult = "sent" | "no_email" | "link_failed" | "email_failed";

/**
 * Makes a fresh confirmation link for a report awaiting confirmation and emails it to the client. The token exists only here
 * and in the email; the database keeps its hash. Any earlier unused link stops working.
 */
export async function deliverConfirmLink(container: Container, reportId: string, company: string, replyTo: string | undefined): Promise<DeliverResult> {
  const report = await container.getReport(reportId);
  if (!report || !report.clientEmail) return "no_email";
  const { token, hash } = issueReportToken();
  const link = await container.createReportLink(reportId, hash);
  if (!link) return "link_failed";
  const url = `${await linkBase()}/report-confirm/${token}`;
  const sent = await container.sendEmail(
    confirmLinkEmail({
      company,
      reportNumber: formatReportNumber(report.number),
      clientName: report.clientName,
      technician: report.technicianName,
      to: report.clientEmail,
      replyTo,
      url,
      expiresAt: link.expiresAt,
      idempotencyKey: `report-link-${reportId}-${hash.slice(0, 16)}`,
    }),
  );
  return sent.ok ? "sent" : "email_failed";
}
