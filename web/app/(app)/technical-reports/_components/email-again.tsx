"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/text-input";
import type { LifecycleState } from "../_actions/report-lifecycle";

type Props = {
  reportId: string;
  clientEmail: string | null;
  email: (id: string, input: { recipients: string }) => Promise<LifecycleState>;
};

/** Emails a sent report's PDF again, to whoever is typed: after a failed email, or for someone else at the client. Folded away by default. */
export function EmailAgain({ reportId, clientEmail, email }: Props) {
  const [recipients, setRecipients] = useState(clientEmail ?? "");
  const [result, setResult] = useState<LifecycleState | null>(null);
  const [isSending, startSending] = useTransition();

  const handleSend = () => {
    setResult(null);
    startSending(async () => setResult(await email(reportId, { recipients })));
  };

  return (
    <details className="rounded-panel border border-hairline bg-surface p-4">
      <summary className="min-h-11 cursor-pointer content-center font-semibold">Email the report</summary>
      <div className="mt-3 flex flex-col gap-3">
        <TextInput id="email-again-to" label="Send to" type="text" inputMode="email" autoCapitalize="none" spellCheck={false} value={recipients} onChange={(event) => setRecipients(event.target.value)} />
        {result && <p role={result.success ? "status" : "alert"} className={`text-body-md font-medium ${result.success ? "text-ink" : "text-danger"}`}>{result.message}</p>}
        <Button type="button" variant="primary" onClick={handleSend} disabled={isSending || recipients.trim() === ""} className="self-start">{isSending ? "Sending…" : "Email the PDF"}</Button>
      </div>
    </details>
  );
}
