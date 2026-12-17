"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionPanel } from "@/components/ui/section-panel";
import { TextInput } from "@/components/ui/text-input";
import type { LifecycleState } from "../_actions/report-lifecycle";

type Props = {
  reportId: string;
  /** The client's email saved on the report, typed in already; the technician can change it or add more. */
  clientEmail: string | null;
  /** What is still missing, from the domain's `readyToSend`; empty when the report can go. */
  reasons: string[];
  /** Owners and admins may email the client in the same step; a technician only finishes the report (SP-16). */
  canEmailClient: boolean;
  send: (id: string, input: { recipients: string }) => Promise<LifecycleState>;
};

/**
 * Finishes the saved draft (SP-16): a technician presses Finish report and the office emails it to the client later. Owners and admins
 * also get a "Send to" field: with addresses typed, the client gets the PDF by email in the same step (SP-13). Nothing is signed.
 * It reads what was last saved, so unsaved edits are not included.
 */
export function SendPanel({ reportId, clientEmail, reasons, canEmailClient, send }: Props) {
  const router = useRouter();
  const [recipients, setRecipients] = useState(canEmailClient ? (clientEmail ?? "") : "");
  const [message, setMessage] = useState<string | null>(null);
  const [isSending, startSending] = useTransition();

  const handleSend = () => {
    setMessage(null);
    startSending(async () => {
      const outcome = await send(reportId, { recipients: canEmailClient ? recipients : "" });
      if (!outcome.success) {
        setMessage(outcome.message);
        return;
      }
      router.refresh();
    });
  };

  return (
    <SectionPanel
      id="send-report"
      title="Finish this report"
      note={canEmailClient ? "Type the client's email to send them the PDF now, or leave it empty to email it later. Once finished, a report can't be edited; a mistake is fixed with a correction." : "The office emails finished reports to the client. Once finished, a report can't be edited; a mistake is fixed with a correction."}
    >
      <div className="flex flex-col gap-4">
        {canEmailClient && (
          <>
            <TextInput
              id="send-to"
              label="Email to client (optional)"
              type="text"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="client@example.com"
              value={recipients}
              onChange={(event) => setRecipients(event.target.value)}
            />
            <p className="-mt-2 text-label-sm text-ink-2">Separate more than one address with commas.</p>
          </>
        )}
        {reasons.length > 0 && (
          <ul className="list-disc pl-5 text-body-md text-ink-2" aria-label="Still to do before finishing">
            {reasons.map((reason) => <li key={reason}>{reason}</li>)}
          </ul>
        )}
        {message && <p role="alert" className="text-body-md font-medium text-danger">{message}</p>}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="button" variant="primary" size="lg" onClick={handleSend} disabled={isSending || reasons.length > 0}>
            {isSending ? "Finishing…" : canEmailClient && recipients.trim() !== "" ? "Finish and email" : "Finish report"}
          </Button>
          <a href={`/technical-reports/${reportId}/preview`} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-control border border-hairline px-4 text-body-md font-semibold text-ink hover:bg-board">
            <FileText className="size-4" aria-hidden="true" />
            Preview PDF
          </a>
        </div>
      </div>
    </SectionPanel>
  );
}
