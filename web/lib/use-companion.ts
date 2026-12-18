"use client";

import { useCallback, useSyncExternalStore } from "react";
import { sharedCompanion, type CompanionBridge, type CompanionStatus } from "@/lib/companion-bridge";

const NONE: CompanionStatus = { glasses: "unregistered", deviceName: "", platform: null };
const noSubscription = () => () => undefined;

/**
 * The companion glasses app, when the page runs inside it: the bridge and the glasses' status, kept up to date. In an ordinary
 * browser (and on the server) `bridge` is null and nothing is shown.
 */
export function useCompanion(): { bridge: CompanionBridge | null; status: CompanionStatus } {
  const bridge = useSyncExternalStore(noSubscription, sharedCompanion, () => null);
  const subscribe = useCallback((onChange: () => void) => (bridge ? bridge.subscribe(onChange) : () => undefined), [bridge]);
  const status = useSyncExternalStore(subscribe, () => bridge?.status() ?? NONE, () => NONE);
  return { bridge, status };
}
