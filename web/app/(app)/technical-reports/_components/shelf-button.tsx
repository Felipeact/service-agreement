"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { ShelfState } from "../_actions/shelf";
import type { SwipeAction } from "./swipe-card";

type Props = { reportId: string; action: SwipeAction; run: (id: string) => Promise<ShelfState> };

const LABELS: Record<SwipeAction, { idle: string; confirm: string | null; busy: string }> = {
  delete: { idle: "Delete draft", confirm: "Yes, delete this draft for good", busy: "Deleting…" },
  archive: { idle: "Archive report", confirm: null, busy: "Archiving…" },
  restore: { idle: "Restore from archive", confirm: null, busy: "Restoring…" },
};

/**
 * The same actions as the swipe on a phone, as a plain button on the report itself, so a desktop or keyboard user can delete a draft
 * or archive a finished report too (SP-19). Delete asks once more; a deleted draft goes back to the list.
 */
export function ShelfButton({ reportId, action, run }: Props) {
  const router = useRouter();
  const [isConfirming, setIsConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isRunning, startRunning] = useTransition();
  const label = LABELS[action];

  const handleClick = () => {
    if (label.confirm && !isConfirming) return setIsConfirming(true);
    setMessage(null);
    startRunning(async () => {
      const outcome = await run(reportId);
      setIsConfirming(false);
      if (!outcome.success) return setMessage(outcome.message);
      if (action === "delete") router.push("/technical-reports");
      else router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="button" variant={action === "delete" ? "danger" : "secondary"} onClick={handleClick} disabled={isRunning}>
          {isRunning ? label.busy : isConfirming && label.confirm ? label.confirm : label.idle}
        </Button>
        {isConfirming && <Button type="button" variant="ghost" onClick={() => setIsConfirming(false)}>Keep it</Button>}
      </div>
      {message && <p role="alert" className="text-body-md font-medium text-danger">{message}</p>}
    </div>
  );
}
