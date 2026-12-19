"use client";

import { useSyncExternalStore } from "react";
import { isInstalled } from "@/components/shell/install-app";

const subscribe = () => () => undefined;

/**
 * True when the sign-in page runs inside the installed Field Reports app (home screen). On iPhone that app keeps its own sign-in,
 * apart from Safari, and an email link always opens in Safari or the mail app's browser, so the link can never sign the app in: only
 * the code can (SP-43). False on the server and in a plain browser tab.
 */
export function useInstalledApp(): boolean {
  return useSyncExternalStore(subscribe, () => isInstalled(window), () => false);
}
