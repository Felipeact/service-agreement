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
  send: (id: string, input: { recipients: string }) => Promise<LifecycleState>;
};

/**
 * Sends the saved draft by email (SP-13): the technician types who gets it and presses Send. No confirmation link and nothing for the
 * client to do: the report is sent and the client receives the PDF. It reads what was last saved, so unsaved edits are not sent.
 */
export function SendPanel({ reportId, clientEmail, reasons, send }: Props) {
  const router = useRouter();
  const [recipients, setRecipients] = useState(clientEmail ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [isSending, startSending] = useTransition();

  const handleSend = () => {
    setMessage(null);
    startSending(async () => {
      const outcome = await send(reportId, { recipients });
      if (!outcome.success) {
        setMessage(outcome.message);
        return;
      }
      router.refresh();
    });
  };

  return (
    <SectionPanel id="send-report" title="Send this report" note="The client gets the report as a PDF by email. Once sent, a report can't be edited; a mistake is fixed with a correction.">
      <div className="flex flex-col gap-4">
        <TextInput
          id="send-to"
          label="Send to"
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
        {reasons.length > 0 && (
          <ul className="list-disc pl-5 text-body-md text-ink-2" aria-label="Still to do before sending">
            {reasons.map((reason) => <li key={reason}>{reason}</li>)}
          </ul>
        )}
        {message && <p role="alert" className="text-body-md font-medium text-danger">{message}</p>}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="button" variant="primary" size="lg" onClick={handleSend} disabled={isSending || reasons.length > 0 || recipients.trim() === ""}>
            {isSending ? "Sending…" : "Send report"}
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
