import type { Metadata } from "next";
import { ScreenTransition } from "@/components/shell/screen-transition";
import { redirect } from "next/navigation";
import { canReport } from "@/domain/technical-reports";
import { ModuleOff } from "../_components/list-view";
import { AssistantSession } from "../_components/assistant-session";
import { reportContext } from "../_data-access/reports";
import { assistantTurnAction, endAssistantAction, readNameplateAction, speakAssistantAction, startAssistantAction, writeUpConversationAction } from "../_actions/assistant";
import { blankValues } from "../_components/state";
import { OfflineCatchUp } from "../_components/offline-catch-up";
import { dictateAction } from "../_actions/dictate";
import { saveReportAction } from "../_actions/save-report";
import { deleteDraftAction } from "../_actions/shelf";

export const metadata: Metadata = { title: "Field assistant" };

/** `?mode=hands-free` opens the big-button screen as soon as the session is live (chosen on New report). */
export default async function FieldAssistantPage({ searchParams }: PageProps<"/technical-reports/assistant">) {
  const { mode, "catch-up": catchUp } = await searchParams;
  const { member, enabled } = await reportContext();
  if (!enabled) return <ModuleOff />;
  if (!canReport(member.role, "create", true)) redirect("/technical-reports");
  const blank = blankValues(member.email);
  return (
    <ScreenTransition>
      {/* Answers recorded with no signal (SP-8) are offered first, so they are never left behind on the phone. On a phone the
          conversation fills the screen, so they open on their own from the Reports list (`?catch-up=1`). */}
      <OfflineCatchUp blank={blank} dictate={dictateAction} turn={assistantTurnAction} readPlate={readNameplateAction} />
      {catchUp !== "1" && <AssistantSession blank={blank} isHandsFree={mode === "hands-free"} start={startAssistantAction} turn={assistantTurnAction} speak={speakAssistantAction} readPlate={readNameplateAction} end={endAssistantAction} save={saveReportAction} discard={deleteDraftAction} writeUp={writeUpConversationAction} />}
    </ScreenTransition>
  );
}
