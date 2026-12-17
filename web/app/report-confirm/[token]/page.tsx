import { getReportConfirmationContainer } from "@/composition";
import { hashReportToken, isReportToken } from "@/application/report-link";
import { LinkNotWorking } from "@/components/review/link-not-working";
import type { ReactNode } from "react";
import { confirmReportAction } from "./actions";
import { ConfirmForm } from "./_components/confirm-form";
import { ClientReport } from "./_components/report-view";

function Page({ children }: { children: ReactNode }) {
  return <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-6 sm:py-10">{children}</main>;
}

/** Reads the link at request time. A token of the wrong shape never reaches the database. */
export default async function ReportConfirmPage({ params }: PageProps<"/report-confirm/[token]">) {
  const { token } = await params;
  if (!isReportToken(token)) return <LinkNotWorking />;
  const view = await getReportConfirmationContainer().view(hashReportToken(token));
  if (!view || view.state === "invalid") return <LinkNotWorking />;
  if (view.state === "expired") return <Page><p role="status" className="rounded-card border border-hairline bg-surface px-4 py-3 text-body-md">This link has expired. Ask the company for a new one.</p></Page>;
  if (view.state === "used") return <Page><p role="status" className="rounded-card border border-hairline bg-surface px-4 py-3 text-body-md">Report {view.report} was already confirmed. Thank you.</p></Page>;
  return (
    <Page>
      <ClientReport view={view} />
      <ConfirmForm action={confirmReportAction.bind(null, token)} />
    </Page>
  );
}
