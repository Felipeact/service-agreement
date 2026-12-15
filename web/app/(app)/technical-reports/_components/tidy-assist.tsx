"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { TidyState } from "../_actions/tidy-description";

type Props = {
  /** The description as typed now. */
  getNotes: () => string;
  /** Called when the technician accepts the proposal. */
  onAccept: (text: string) => void;
  tidy: (notes: string) => Promise<TidyState>;
};

/** Offers a tidier version of the description. The AI proposes; nothing changes until the technician accepts. */
export function TidyAssist({ getNotes, onAccept, tidy }: Props) {
  const [proposal, setProposal] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isWorking, startWorking] = useTransition();

  const handleAsk = () => {
    setMessage(null);
    setProposal(null);
    startWorking(async () => {
      const outcome = await tidy(getNotes());
      if (outcome.success) setProposal(outcome.text);
      else setMessage(outcome.message);
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <Button type="button" onClick={handleAsk} disabled={isWorking} className="self-start">{isWorking ? "Tidying…" : "Tidy my words"}</Button>
      {message && <p role="status" className="text-body-md text-ink-2">{message}</p>}
      {proposal && (
        <div className="flex flex-col gap-3 rounded-card border border-hairline bg-action-tint p-3 sm:p-4" aria-label="Suggested wording">
          <p className="text-label-sm font-semibold text-ink-2">Suggested wording. Check it before you use it.</p>
          <p className="whitespace-pre-wrap text-body-md">{proposal}</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="primary" onClick={() => { onAccept(proposal); setProposal(null); }}>Use this</Button>
            <Button type="button" onClick={() => setProposal(null)}>Keep mine</Button>
          </div>
        </div>
      )}
    </div>
  );
}
