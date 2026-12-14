import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { canReport } from "@/domain/technical-reports";
import { ModuleOff } from "../_components/list-view";
import { AssistantSession } from "../_components/assistant-session";
import { reportContext } from "../_data-access/reports";
import { assistantTurnAction, endAssistantAction, readNameplateAction, speakAssistantAction, startAssistantAction } from "../_actions/assistant";
import { blankValues } from "../_components/state";

export const metadata: Metadata = { title: "Field assistant" };

/** `?mode=hands-free` opens the big-button screen as soon as the session is live (chosen on New report). */
export default async function FieldAssistantPage({ searchParams }: PageProps<"/technical-reports/assistant">) {
  const { mode } = await searchParams;
  const { member, enabled } = await reportContext();
  if (!enabled) return <ModuleOff />;
  if (!canReport(member.role, "create", true)) redirect("/technical-reports");
  return (
    <AssistantSession blank={blankValues(member.email)} isHandsFree={mode === "hands-free"} start={startAssistantAction} turn={assistantTurnAction} speak={speakAssistantAction} readPlate={readNameplateAction} end={endAssistantAction} />
  );
}
