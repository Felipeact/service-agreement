"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/text-input";
import type { RedactState } from "../_actions/redact";

type Props = {
  reportId: string;
  redact: (reportId: string, reason: string) => Promise<RedactState>;
  /** A suggested reason, such as "Past the retention period". */
  defaultReason?: string;
};

/** Asks for a reason, then removes the site contact's personal data from one sent report. The button says what it will do before it does it. */
export function RedactForm({ reportId, redact, defaultReason = "" }: Props) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState(defaultReason);
  const [message, setMessage] = useState<string | null>(null);
  const [isWorking, startWorking] = useTransition();

  const handleConfirm = () => {
    setMessage(null);
    startWorking(async () => {
      const outcome = await redact(reportId, reason).catch(() => ({ success: false, message: "It could not be done right now. Try again in a moment." }) as RedactState);
      setMessage(outcome.message);
      if (outcome.success) {
        setIsOpen(false);
        router.refresh();
      }
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {!isOpen ? (
        <Button type="button" onClick={() => setIsOpen(true)} className="self-start">Remove personal data</Button>
      ) : (
        <div className="flex flex-col gap-3 rounded-card border border-hairline p-3 sm:p-4">
          <p className="text-body-md text-ink-2">
            This removes the client&apos;s email and the name and role of whoever signed. The rest of the report stays exactly as sent. It can&apos;t be undone, and it is recorded.
          </p>
          <TextInput id={`redact-${reportId}`} label="Reason" value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="primary" onClick={handleConfirm} disabled={isWorking || reason.trim().length < 3}>{isWorking ? "Removing…" : "Remove personal data"}</Button>
            <Button type="button" onClick={() => setIsOpen(false)} disabled={isWorking}>Cancel</Button>
          </div>
        </div>
      )}
      {message && <p role="status" className="text-body-md text-ink-2">{message}</p>}
    </div>
  );
}
