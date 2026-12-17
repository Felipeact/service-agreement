"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/text-input";
import type { WebhookState } from "../_actions/webhook";

type Props = {
  /** The saved address, or null when there is none. */
  url: string | null;
  save: (url: unknown) => Promise<WebhookState>;
  remove: () => Promise<WebhookState>;
};

/** Sets, replaces or removes the one webhook address. After a save the new signing secret is shown once, with a copy button. */
export function WebhookSettings({ url, save, remove }: Props) {
  const router = useRouter();
  const [value, setValue] = useState(url ?? "");
  const [secret, setSecret] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [isConfirmingRemove, setIsConfirmingRemove] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isWorking, startWorking] = useTransition();

  const run = (action: () => Promise<WebhookState>) => {
    setMessage(null);
    setIsCopied(false);
    startWorking(async () => {
      const outcome = await action().catch(() => ({ success: false, message: "It could not be done right now. Try again in a moment." }) as WebhookState);
      setMessage({ text: outcome.message, isError: !outcome.success });
      if (!outcome.success) return;
      setSecret(outcome.secret);
      setIsConfirmingRemove(false);
      if (outcome.url === null) setValue("");
      router.refresh();
    });
  };

  const handleCopy = async () => {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      setIsCopied(true);
    } catch {
      setIsCopied(false);
      setMessage({ text: "Copying isn't available here. Select the secret and copy it by hand.", isError: true });
    }
  };

  return (
    <div className="flex flex-col gap-4 sm:max-w-xl">
      <TextInput id="webhook-url" label="Address that receives the messages" type="url" inputMode="url" autoComplete="off" placeholder="https://example.com/hooks/service-pacts" value={value} onChange={(event) => setValue(event.target.value)} />
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="button" variant="primary" onClick={() => run(() => save(value))} disabled={isWorking || value.trim() === ""}>
          {isWorking ? "Sending a test…" : url && value.trim() === url ? "Make a new secret" : "Save and send a test"}
        </Button>
        {url && !isConfirmingRemove && <Button type="button" onClick={() => setIsConfirmingRemove(true)} disabled={isWorking}>Remove webhook</Button>}
        {url && isConfirmingRemove && (
          <>
            <Button type="button" variant="danger" onClick={() => run(remove)} disabled={isWorking}>Yes, remove it</Button>
            <Button type="button" onClick={() => setIsConfirmingRemove(false)} disabled={isWorking}>Keep it</Button>
          </>
        )}
      </div>
      {message && <p role={message.isError ? "alert" : "status"} className={message.isError ? "text-body-md font-medium text-danger" : "text-body-md text-ink-2"}>{message.text}</p>}
      {secret && (
        <div className="flex flex-col gap-2 rounded-card border border-hairline bg-surface p-4">
          <p className="text-body-md font-semibold">Signing secret</p>
          <code className="break-all rounded-control bg-board px-3 py-2 text-body-md" data-testid="webhook-secret">{secret}</code>
          <p className="text-label-sm text-ink-2">Your receiver uses it to check each message came from Service Pacts. We can&apos;t show it again. If you lose it, make a new one.</p>
          <Button type="button" onClick={() => void handleCopy()} className="self-start">{isCopied ? "Copied" : "Copy secret"}</Button>
        </div>
      )}
    </div>
  );
}
