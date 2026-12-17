"use client";

import { Glasses } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { hasChoice, sourceName, type CaptureSource } from "@/domain/technical-reports/capture-source";

type Props = {
  sources: CaptureSource[];
  /** The saved choice, or null for the phone's default microphone. */
  value: string | null;
  onChange: (id: string | null) => void;
  /** Asks the browser for the microphone once so it shows the names of paired glasses and headsets. */
  onFind: () => void;
  isFinding: boolean;
};

const PHONE_DEFAULT = "";

/**
 * Where the assistant listens from: the phone, or a pair of smart glasses or a headset paired with it over Bluetooth. Presentational:
 * the session lists the microphones and remembers the choice on this device.
 */
export function MicrophonePicker({ sources, value, onChange, onFind, isFinding }: Props) {
  if (!hasChoice(sources)) {
    return (
      <div className="flex flex-col gap-2 rounded-card border border-hairline bg-surface p-3">
        <div className="flex items-start gap-3">
          <Glasses className="mt-0.5 size-5 shrink-0 text-action" aria-hidden="true" />
          <div>
            <p className="text-[14px] font-semibold">Wearing smart glasses or a headset?</p>
            <p className="text-[12px] text-ink-2">Pair them with this phone in its Bluetooth settings, then find them here to talk with the phone in your pocket.</p>
          </div>
        </div>
        <Button type="button" size="lg" className="self-start" onClick={onFind} disabled={isFinding}>{isFinding ? "Looking…" : "Find my glasses"}</Button>
      </div>
    );
  }
  const isSavedThere = value !== null && sources.some((source) => source.id === value);
  return (
    <div className="flex flex-col gap-1.5 rounded-card border border-hairline bg-surface p-3">
      <Select id="assistant-microphone" label="Listen through" value={isSavedThere ? value : PHONE_DEFAULT} onChange={(event) => onChange(event.target.value === PHONE_DEFAULT ? null : event.target.value)}>
        <option value={PHONE_DEFAULT}>This phone (default)</option>
        {sources.filter((source) => source.kind !== "phone").map((source) => <option key={source.id} value={source.id}>{sourceName(source)}</option>)}
        {sources.filter((source) => source.kind === "phone").map((source) => <option key={source.id} value={source.id}>{source.label}</option>)}
      </Select>
      <p className="text-[12px] text-ink-2">Remembered on this phone. If the glasses are off or out of range, the phone&apos;s microphone is used.</p>
    </div>
  );
}
