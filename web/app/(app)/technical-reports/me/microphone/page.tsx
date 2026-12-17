import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";
import { ScreenTransition } from "@/components/shell/screen-transition";
import { ModuleOff } from "../../_components/list-view";
import { reportContext } from "../../_data-access/reports";
import { MicrophoneSettings } from "../_components/microphone-settings";

export const metadata: Metadata = { title: "Microphone and glasses" };

/** Me › Microphone and glasses: choose the phone, smart glasses or a headset for the assistant before a job. */
export default async function MicrophonePage() {
  const { enabled } = await reportContext();
  if (!enabled) return <ModuleOff />;
  return (
    <ScreenTransition>
      <div className="flex flex-col gap-4">
        <div className="max-lg:hidden"><PageHeader title="Microphone and glasses" /></div>
        <MicrophoneSettings />
      </div>
    </ScreenTransition>
  );
}
