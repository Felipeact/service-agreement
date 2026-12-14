import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/shell/page-header";
import { canReport } from "@/domain/technical-reports";
import { ModuleOff } from "../_components/list-view";
import { AssistantSession } from "../_components/assistant-session";
import { reportContext } from "../_data-access/reports";
import { assistantTurnAction, endAssistantAction, readNameplateAction, speakAssistantAction, startAssistantAction } from "../_actions/assistant";
import { blankValues } from "../_components/state";

export const metadata: Metadata = { title: "Field assistant" };

export default async function FieldAssistantPage() {
  const { member, enabled } = await reportContext();
  if (!enabled) return <ModuleOff />;
  if (!canReport(member.role, "create", true)) redirect("/technical-reports");
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Field assistant" subtitle="Talk through the job. It writes the draft." />
      <AssistantSession blank={blankValues(member.email)} start={startAssistantAction} turn={assistantTurnAction} speak={speakAssistantAction} readPlate={readNameplateAction} end={endAssistantAction} />
    </div>
  );
}
