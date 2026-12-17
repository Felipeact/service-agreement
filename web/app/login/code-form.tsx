"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useActionState, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { isSignInCode } from "@/domain/sign-in-code";
import { domainSchema, text } from "@/lib/forms/domain-schema";
import { verifySignInCodeAction } from "./actions";
import { CodeFields } from "./code-fields";
import { INITIAL_CODE_STATE, type CodeState } from "./state";

const codeSchema = domainSchema({ code: text() }, (input) => (isSignInCode(input.code) ? { ok: true } : { ok: false, errors: { code: "invalid" } }));

/** The code form shown once a sign-in email is sent: a text that cannot be a code is refused in the browser, any other is checked. */
export function CodeForm({ email, chooseAnotherEmail }: { email: string; chooseAnotherEmail?: () => Promise<void> }) {
  const [state, action, actionPending] = useActionState(verifySignInCodeAction, INITIAL_CODE_STATE);
  const [transitionPending, startTransition] = useTransition();
  const [refused, setRefused] = useState(false);
  const form = useForm<{ code: string }>({ resolver: zodResolver(codeSchema) as never, defaultValues: { code: "" }, mode: "onSubmit" });
  const handleSubmit = form.handleSubmit(
    (_values, event) => {
      const element = event?.target as HTMLFormElement | undefined;
      if (!element) return;
      setRefused(false);
      const data = new FormData(element);
      startTransition(() => action(data));
    },
    () => setRefused(true),
  );
  const shown: CodeState = refused ? { status: "invalid_code" } : state;
  return <CodeFields email={email} state={shown} pending={actionPending || transitionPending} onSubmit={handleSubmit} register={form.register} chooseAnotherEmail={chooseAnotherEmail} />;
}
