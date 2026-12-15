"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { LifecycleState } from "../_actions/report-lifecycle";

/** Emails the client a new confirmation link. The earlier link stops working. */
export function ResendLinkButton({ reportId, resend }: { reportId: string; resend: (id: string) => Promise<LifecycleState> }) {
  const [message, setMessage] = useState<string | null>(null);
  const [isWorking, startWorking] = useTransition();
  const handleClick = () => {
    setMessage(null);
    startWorking(async () => setMessage((await resend(reportId)).message));
  };
  return (
    <div className="flex flex-col gap-2">
      <p className="text-body-md text-ink-2">Waiting for the client to confirm.</p>
      <Button type="button" onClick={handleClick} disabled={isWorking} className="self-start">{isWorking ? "Sending…" : "Send the link again"}</Button>
      {message && <p role="status" className="text-body-md font-medium">{message}</p>}
    </div>
  );
}
