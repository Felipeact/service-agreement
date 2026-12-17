"use client";

import { useEffect, useState } from "react";
import { readDraft } from "@/lib/offline-draft";
import { isWorthResuming, loadSession } from "@/lib/assistant-session-store";
import { listAnswers } from "@/lib/offline-interview-store";

/** Where each way of writing a report starts. The assistant reads `mode`; the editor opens with `by=typing`. */
export const NEW_REPORT_ROUTES = {
  handsFree: "/technical-reports/assistant?mode=hands-free",
  camera: "/technical-reports/assistant",
  typing: "/technical-reports/new?by=typing",
} as const;

/** Where answers recorded with no signal are turned into a draft (SP-8). */
export const OFFLINE_CATCH_UP_HREF = "/technical-reports/assistant?catch-up=1";

/** Work left on this phone: a typed draft, an unfinished conversation, answers recorded with no signal. */
export type PhoneLeftovers = { typed: boolean; talked: boolean; offlineAnswers: boolean };

/**
 * What the technician left on this phone, so starting a new report never hides it. Browser storage can only be read after hydration,
 * so everything starts false and arrives in an effect. Shared by the New report page and the New report sheet of the installed app.
 */
export function usePhoneLeftovers(): PhoneLeftovers {
  const [left, setLeft] = useState<PhoneLeftovers>({ typed: false, talked: false, offlineAnswers: false });
  useEffect(() => {
    const now = Date.now();
    const session = loadSession(window.localStorage, now);
    const typed = readDraft(window.localStorage, null, now) !== null;
    const talked = Boolean(session && isWorthResuming(session));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLeft((current) => ({ ...current, typed, talked }));
    void listAnswers(now).then((answers) => setLeft((current) => ({ ...current, offlineAnswers: answers.length > 0 }))).catch(() => undefined);
  }, []);
  return left;
}
