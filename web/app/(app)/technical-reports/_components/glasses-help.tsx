import { ASSISTANT_NAME } from "@/domain/technical-reports/assistant";

/** What a technician should know before using smart glasses with the assistant: people nearby, where glasses photos go, and keeping the app open. */
export function GlassesHelp({ canKeepScreenOn }: { canKeepScreenOn: boolean }) {
  return (
    <details className="rounded-card border border-hairline bg-surface p-3 text-[13px]">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Using smart glasses</summary>
      <ul className="mt-1 flex list-disc flex-col gap-1.5 pl-5 text-ink-2">
        <li>Glasses work here as a headset: you talk and hear {ASSISTANT_NAME} through them, and the phone does the work. Ray-Ban Meta, Oakley Meta, Android XR glasses and any Bluetooth headset work the same way.</li>
        <li>People nearby may not notice glasses are listening. Tell them, and get their agreement before you start, the same as with the phone.</li>
        <li>Photos you take with the button on the glasses are saved to your phone by the Meta AI app and stay on the phone until you add them. Photos you ask for with &quot;Hey Meta&quot; go through Meta AI, under Meta&apos;s terms. To add glasses photos to a report, use From your glasses under a unit&apos;s photos.</li>
        <li>{canKeepScreenOn ? "Keep this app open during the session. The screen stays on, so the phone can sit in your pocket; if you switch apps or lock the phone, the assistant stops listening." : "Keep this app open and the screen on during the session. If you switch apps or the phone locks, the assistant stops listening."}</li>
      </ul>
    </details>
  );
}
