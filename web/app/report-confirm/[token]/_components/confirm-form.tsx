"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/text-input";
import type { ConfirmState } from "../actions";

type Props = { action: (state: ConfirmState, formData: FormData) => Promise<ConfirmState> };

/** The one thing the client does: type their name and confirm. */
export function ConfirmForm({ action }: Props) {
  const [state, formAction, isPending] = useActionState(action, { status: "idle" } as ConfirmState);
  if (state.status === "done") return <p role="status" className="rounded-card border border-hairline bg-action-tint px-4 py-3 text-body-md font-medium">Thank you. The report is confirmed.</p>;
  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-panel border border-hairline bg-surface p-4 shadow-card sm:p-5">
      <h2 className="text-[15px] font-semibold">Confirm this report</h2>
      <p className="text-body-md text-ink-2">By confirming, you say this report matches the work that was done.</p>
      <TextInput id="confirm-name" name="name" label="Your name" autoComplete="name" required maxLength={200} />
      <TextInput id="confirm-role" name="role" label="Your role (optional)" autoComplete="organization-title" maxLength={200} />
      {state.status === "error" && <p role="alert" className="text-body-md font-medium text-danger">{state.message}</p>}
      <Button type="submit" variant="primary" disabled={isPending} className="self-start">{isPending ? "Confirming…" : "Confirm report"}</Button>
    </form>
  );
}
