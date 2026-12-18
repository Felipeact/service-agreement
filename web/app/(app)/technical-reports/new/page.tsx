import Link from "next/link";
import type { Metadata } from "next";
import { ScreenTransition } from "@/components/shell/screen-transition";
import { redirect } from "next/navigation";
import { Crumbs, PageHeader } from "@/components/shell/page-header";
import { canReport } from "@/domain/technical-reports";
import { ModuleOff } from "../_components/list-view";
import { NewReportChoice } from "../_components/new-report-choice";
import { ReportEditor } from "../_components/report-editor";
import { reportContext } from "../_data-access/reports";
import { loadPrefillAction, searchContractsAction } from "../_actions/contract-prefill";
import { saveReportAction } from "../_actions/save-report";
import { dictateAction } from "../_actions/dictate";
import { tidyDescriptionAction } from "../_actions/tidy-description";
import { blankValues } from "../_components/state";

export const metadata: Metadata = { title: "New field report" };

/** First the choice of how to write the report (hands free, talk and show, or type); `?by=typing` opens the form. */
export default async function NewTechnicalReportPage({ searchParams }: PageProps<"/technical-reports/new">) {
  const { by } = await searchParams;
  const { member, enabled } = await reportContext();
  if (!enabled) return <ModuleOff />;
  if (!canReport(member.role, "create", true)) redirect("/technical-reports");
  if (by !== "typing") {
    return (
      <ScreenTransition>
        <div className="flex flex-col gap-6">
          <PageHeader title="New report" subtitle="How do you want to write it?" />
          <NewReportChoice />
        </div>
      </ScreenTransition>
    );
  }
  return (
    <ScreenTransition>
      <div className="flex flex-col gap-6">
        <PageHeader
          crumbs={<Crumbs trail={[{ href: "/technical-reports", label: "Reports" }]} current={"New"} />}
          title="New report"
          subtitle="Type it"
          action={
            <Link href="/technical-reports/new" className="btn white sm">
              Choose another way
            </Link>
          }
        />
        <ReportEditor reportId={null} initial={blankValues(member.email)} save={saveReportAction} tidy={tidyDescriptionAction} dictate={dictateAction} contracts={{ search: searchContractsAction, loadPrefill: loadPrefillAction }} />
      </div>
    </ScreenTransition>
  );
}
