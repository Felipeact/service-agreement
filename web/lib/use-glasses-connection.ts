"use client";

import { useCallback, useEffect, useState } from "react";
import { glassesConnection, type CaptureSource, type GlassesConnection } from "@/domain/technical-reports/capture-source";
import { scanMicrophones } from "@/lib/capture-sources";
import { useCompanion } from "@/lib/use-companion";

/**
 * Whether smart glasses are connected right now (SP-7), kept up to date as Bluetooth devices come and go and, inside the companion
 * app, as the app's glasses status changes. `check` asks for the microphone once so the browser shows device names, then lets it go.
 * `connectInApp` is set only inside the companion app: it asks the app to connect the glasses.
 */
export function useGlassesConnection(): { connection: GlassesConnection; isChecking: boolean; check: () => Promise<void>; connectInApp: (() => void) | null } {
  const companion = useCompanion();
  const [scan, setScan] = useState<{ sources: CaptureSource[]; areNamesShown: boolean }>({ sources: [], areNamesShown: false });
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    const media = navigator.mediaDevices;
    const handleDeviceChange = () => void scanMicrophones(media).then(setScan);
    handleDeviceChange();
    media?.addEventListener?.("devicechange", handleDeviceChange);
    return () => media?.removeEventListener?.("devicechange", handleDeviceChange);
  }, []);

  const check = useCallback(async () => {
    const media = navigator.mediaDevices;
    setIsChecking(true);
    try {
      if (media?.getUserMedia) {
        const stream = await media.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      }
    } catch {
      // Microphone refused: the status stays "not checked yet" and the steps say to allow it.
    } finally {
      setScan(await scanMicrophones(media));
      setIsChecking(false);
    }
  }, []);

  const bridge = companion.bridge;
  const connectInApp = useCallback(() => bridge?.connect(), [bridge]);
  const connection = glassesConnection({ ...scan, companion: bridge ? companion.status : null });
  return { connection, isChecking, check, connectInApp: bridge ? connectInApp : null };
}
