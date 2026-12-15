"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/text-input";
import { RETENTION_YEARS } from "@/domain/technical-reports";
import type { RedactState } from "../_actions/redact";

type Props = { years: number; save: (years: unknown) => Promise<RedactState> };

/** How many years a sent report's personal data is kept before it is listed for removal. */
export function RetentionSetting({ years, save }: Props) {
  const router = useRouter();
  const [value, setValue] = useState(String(years));
  const [message, setMessage] = useState<string | null>(null);
  const [isWorking, startWorking] = useTransition();

  const handleSave = () => {
    setMessage(null);
    startWorking(async () => {
      const outcome = await save(value).catch(() => ({ success: false, message: "It could not be saved right now. Try again in a moment." }) as RedactState);
      setMessage(outcome.message);
      if (outcome.success) router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-3 sm:max-w-sm">
      <TextInput id="retention-years" label="Keep personal data for (years)" type="number" inputMode="numeric" min={RETENTION_YEARS.min} max={RETENTION_YEARS.max} value={value} onChange={(event) => setValue(event.target.value)} />
      <Button type="button" onClick={handleSave} disabled={isWorking || value === String(years)} className="self-start">{isWorking ? "Saving…" : "Save period"}</Button>
      {message && <p role="status" className="text-body-md text-ink-2">{message}</p>}
    </div>
  );
}
