"use client";

import type { FormEvent } from "react";
import type { UseFormRegister } from "react-hook-form";
import { useInstalledApp } from "./installed-app";
import type { CodeState } from "./state";

const CODE_NOTICES: Record<Exclude<CodeState["status"], "idle">, string> = {
  invalid_code: "That code is wrong or has expired. Check the latest email, or send a new one.",
  rate_limited: "Too many tries. Wait a minute and try again.",
  unavailable: "We couldn't check the code. Try again.",
};

type CodeFieldsProps = {
  /** The address the email went to; the code is checked against it. */
  email: string;
  state: CodeState;
  pending: boolean;
  action?: (formData: FormData) => void;
  /** The browser-side form (React Hook Form); without it the field is plain and posts through `action`. */
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  register?: UseFormRegister<{ code: string }>;
  /** Forgets the address so the empty email form shows again; without it the link is left out. */
  chooseAnotherEmail?: () => Promise<void>;
};

/**
 * The second way in, under "link sent": the code from the same email. It signs in this browser, so it works when the phone
 * opens the link somewhere else, such as the mail app's own browser or Safari instead of the installed Field Reports app (SP-9).
 */
export function CodeFields({ email, state, pending, action, onSubmit, register, chooseAnotherEmail }: CodeFieldsProps) {
  const notice = state.status === "idle" ? undefined : CODE_NOTICES[state.status];
  const installedApp = useInstalledApp();
  return (
    <>
      <form action={action} onSubmit={onSubmit} noValidate data-purpose="sign-in-code-form" style={{ display: "grid", gap: "12px" }}>
        <input type="hidden" name="email" value={email} />
        <label className="f" htmlFor="sign-in-code">
          Or type the code from the email
          <input className="in" id="sign-in-code" type="text" autoComplete="one-time-code" inputMode="numeric" maxLength={14} placeholder="123456" style={{ letterSpacing: ".3em" }} {...(register ? register("code") : { name: "code" })} aria-describedby="sign-in-code-help" aria-invalid={notice ? true : undefined} />
        </label>
        <p className="muted" id="sign-in-code-help" style={{ margin: 0, fontSize: "14px" }}>
          {installedApp ? "In this app, sign in with the code. Don't tap the link: it signs in Safari instead and the code stops working." : "Use this if the link opens in another browser or app."}
        </p>
        {notice && (
          <p role="alert" data-purpose="code-alert" style={{ margin: 0, padding: "12px 14px", borderRadius: "14px", background: "var(--warnbg)", color: "var(--warn)", fontSize: "14px" }}>
            {notice}
          </p>
        )}
        <button className="btn glass" type="submit" disabled={pending}>
          {pending ? "Signing in..." : "Sign in with code"}
        </button>
      </form>
      {chooseAnotherEmail && (
        <form action={chooseAnotherEmail} data-purpose="choose-another-email" style={{ textAlign: "center" }}>
          <button type="submit" style={{ background: "none", border: 0, cursor: "pointer", minHeight: "44px", fontSize: "14px", color: "var(--ink2)", textDecoration: "underline" }}>
            Not {email}? Use a different email
          </button>
        </form>
      )}
    </>
  );
}
