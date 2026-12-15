"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { SectionPanel } from "@/components/ui/section-panel";
import { Select } from "@/components/ui/select";
import { TextInput } from "@/components/ui/text-input";
import type { SignoffMode } from "@/domain/technical-reports";
import type { LifecycleState } from "../_actions/report-lifecycle";

type Props = {
  reportId: string;
  /** What is still missing, from the domain's `readyToSend` for each way of confirming; empty when the report can go. */
  reasonsByMode: Record<SignoffMode, string[]>;
  send: (id: string, input: { mode: SignoffMode; signoffName: string | null; signoffRole: string | null }) => Promise<LifecycleState>;
};

/** Confirmation is by email link or none: the report goes to the client attached to the invoice, so nobody signs on site. The domain still knows `on_site`; it is just not offered. */
const MODE_LABELS: Record<Exclude<SignoffMode, "on_site">, string> = {
  link: "Email the client a confirmation link",
  none: "Send without a client confirmation",
};

/** Sends the saved draft. It reads what was last saved, so unsaved edits are not sent. */
export function SendPanel({ reportId, reasonsByMode, send }: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<SignoffMode>("link");
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isSending, startSending] = useTransition();
  const reasons = reasonsByMode[mode];

  const handleSend = () => {
    setMessage(null);
    startSending(async () => {
      const outcome = await send(reportId, { mode, signoffName: mode === "on_site" ? name.trim() || null : null, signoffRole: mode === "on_site" ? role.trim() || null : null });
      if (!outcome.success) {
        setMessage(outcome.message);
        return;
      }
      router.refresh();
    });
  };

  return (
    <SectionPanel id="send-report" title="Send this report" note="Once sent, a report can't be edited. A mistake is fixed with a correction.">
      <div className="flex flex-col gap-4">
        <Select id="signoff-mode" label="Client confirmation" value={mode} onChange={(event) => setMode(event.target.value as SignoffMode)}>
          {(Object.keys(MODE_LABELS) as Array<keyof typeof MODE_LABELS>).map((value) => <option key={value} value={value}>{MODE_LABELS[value]}</option>)}
        </Select>
        {mode === "on_site" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput id="signoff-name" label="Name of the person signing" value={name} onChange={(event) => setName(event.target.value)} />
            <TextInput id="signoff-role" label="Their role (optional)" value={role} onChange={(event) => setRole(event.target.value)} />
          </div>
        )}
        {reasons.length > 0 && (
          <ul className="list-disc pl-5 text-body-md text-ink-2" aria-label="Still to do before sending">
            {reasons.map((reason) => <li key={reason}>{reason}</li>)}
          </ul>
        )}
        {message && <p role="alert" className="text-body-md font-medium text-danger">{message}</p>}
        <Button type="button" variant="primary" onClick={handleSend} disabled={isSending || reasons.length > 0 || (mode === "on_site" && name.trim() === "")} className="self-start">
          {isSending ? "Sending…" : "Send report"}
        </Button>
      </div>
    </SectionPanel>
  );
}
