"use client";

import { useEffect, useState } from "react";
import type { CaptureSource } from "@/domain/technical-reports/capture-source";
import { listMicrophones, loadMicrophoneChoice, saveMicrophoneChoice } from "@/lib/capture-sources";
import { GlassesHelp } from "../../_components/glasses-help";
import { GlassesStatus } from "../../_components/glasses-status";
import { MicrophonePicker } from "../../_components/microphone-picker";

/**
 * Where the assistant listens from, chosen before a job: the phone, or smart glasses or a headset paired over Bluetooth. The choice is
 * kept on this phone and the conversation uses it; the same picker shows on the assistant's start screen.
 */
export function MicrophoneSettings() {
  const [sources, setSources] = useState<CaptureSource[]>([]);
  const [choice, setChoice] = useState<string | null>(null);
  const [isFinding, setIsFinding] = useState(false);
  const [canKeepScreenOn, setCanKeepScreenOn] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    // Browser storage and devices can only be read after hydration, so they arrive in an effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setChoice(loadMicrophoneChoice(window.localStorage));
    setCanKeepScreenOn("wakeLock" in navigator);
    void listMicrophones(navigator.mediaDevices).then(setSources);
    const handleDeviceChange = () => void listMicrophones(navigator.mediaDevices).then(setSources);
    navigator.mediaDevices?.addEventListener?.("devicechange", handleDeviceChange);
    return () => navigator.mediaDevices?.removeEventListener?.("devicechange", handleDeviceChange);
  }, []);

  const handleChange = (id: string | null) => {
    setChoice(id);
    saveMicrophoneChoice(window.localStorage, id);
  };

  /** Asks for the microphone once so the browser names paired glasses and headsets, then lets it go straight away. */
  const handleFind = async () => {
    if (!navigator.mediaDevices?.getUserMedia) return setNotice("This browser can't list microphones. The phone's own microphone is used.");
    setIsFinding(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      const found = await listMicrophones(navigator.mediaDevices);
      setSources(found);
      setNotice(found.length > 1 ? null : "Only the phone's microphone was found. Pair the glasses in the phone's Bluetooth settings, then try again.");
    } catch {
      setNotice("Allow the microphone in your browser settings to find your glasses.");
    } finally {
      setIsFinding(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-3.5">
      <p className="text-body-md text-ink-2">Pick where the assistant listens. The choice is kept on this phone.</p>
      <GlassesStatus microphoneInUse={choice} onUseGlasses={handleChange} onChecked={() => void listMicrophones(navigator.mediaDevices).then(setSources)} />
      <MicrophonePicker sources={sources} value={choice} onChange={handleChange} onFind={() => void handleFind()} isFinding={isFinding} />
      {notice && <p role="status" className="text-body-md font-medium text-ink">{notice}</p>}
      <GlassesHelp canKeepScreenOn={canKeepScreenOn} />
    </div>
  );
}
