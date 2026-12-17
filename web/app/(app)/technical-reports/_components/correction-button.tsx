"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { LifecycleState } from "../_actions/report-lifecycle";

type Props = {
  reportId: string;
  authorName: string;
  createVersion: (id: string, authorName: string) => Promise<LifecycleState>;
};

/** Starts a correction: a new draft copied from the sent report, which stays as it was. */
export function CorrectionButton({ reportId, authorName, createVersion }: Props) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [isWorking, startWorking] = useTransition();

  const handleClick = () => {
    setMessage(null);
    startWorking(async () => {
      const outcome = await createVersion(reportId, authorName);
      if (!outcome.success) {
        setMessage(outcome.message);
        return;
      }
      router.push(`/technical-reports/${outcome.id}`);
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <Button type="button" onClick={handleClick} disabled={isWorking} className="self-start">{isWorking ? "Starting…" : "Create a correction"}</Button>
      {message && <p role="alert" className="text-body-md font-medium text-danger">{message}</p>}
    </div>
  );
}
