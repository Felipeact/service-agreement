"use client";

import { useState, type FormEvent } from "react";
import type { UseFormRegister } from "react-hook-form";
import { useInstalledApp } from "./installed-app";
import type { LoginState } from "./state";

type Notice = { title: string; detail?: string };

const NOTICES: Partial<Record<LoginState["status"], Notice>> = {
  invalid_email: { title: "Enter a valid email address." },
  rate_limited: { title: "Too many sign-in emails.", detail: "Wait a minute and try again." },
  unavailable: { title: "We couldn't send the link.", detail: "Try again." },
};

/** What the mockup's alert says when a link has expired or was already used (the visitor arrived from `/login?error=link_invalid`). */
const LINK_EXPIRED: Notice = { title: "Sign-in link expired or consumed.", detail: "Please enter your email below to receive a new one." };

type LoginFieldsProps = {
  state: LoginState;
  pending: boolean;
  /** Set when the user arrived from a link that failed (`/login?error=link_invalid`). */
  linkInvalid: boolean;
  action?: (formData: FormData) => void;
  /** The browser-side form (React Hook Form); without it the field is plain and posts through `action`. */
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  register?: UseFormRegister<{ email: string }>;
};

/**
 * The sign-in card's content from the owner's mockup (docs/service_pacts_sign_in_animated_split_1): an alert when
 * something needs saying, the email form, and a confirmation once the link is sent. The mockup shows its expired-link
 * alert permanently as a demonstration; here it appears only when it is true.
 */
export function LoginFields({ state, pending, linkInvalid, action, onSubmit, register }: LoginFieldsProps) {
  const [dismissed, setDismissed] = useState(false);
  const installedApp = useInstalledApp();
  const notice = NOTICES[state.status] ?? (state.status === "idle" && linkInvalid ? LINK_EXPIRED : undefined);
  const email = state.status === "idle" ? "" : state.email;
  return (
    <>
      {notice && !dismissed && (
        <div className="note warn" data-purpose="alert-expired-token" role="alert" style={{ display: "flex", gap: "10px", alignItems: "flex-start", padding: "12px 14px", borderRadius: "14px", background: "var(--warnbg)", color: "var(--warn)", fontSize: "14px" }}>
          <div style={{ flex: 1 }}>
            <b style={{ fontWeight: 600 }}>{notice.title}</b>
            {notice.detail && <span style={{ display: "block" }}>{notice.detail}</span>}
          </div>
          <button aria-label="Dismiss notice" type="button" onClick={() => setDismissed(true)} style={{ background: "none", border: 0, cursor: "pointer", color: "inherit", minWidth: "32px", minHeight: "32px" }}>
            ×
          </button>
        </div>
      )}
      <form action={action} onSubmit={onSubmit} noValidate data-purpose="sign-in-form" id="signin-form" style={{ display: "grid", gap: "16px" }}>
        <label className="f" htmlFor="work-email">
          Work email
          <input className="in" id="work-email" type="email" autoComplete="email" placeholder="you@company.com" defaultValue={email} {...(register ? register("email") : { name: "email" })} aria-invalid={state.status === "invalid_email" ? true : undefined} />
        </label>
        <button className="btn dark" id="submit-btn" type="submit" disabled={pending}>
          {pending ? "Sending secure link..." : state.status === "sent" ? "Resend link" : "Email me a sign-in link"}
        </button>
      </form>
      {state.status !== "sent" && (
        <p className="muted" style={{ margin: 0, fontSize: "14px" }}>
          Or type the code from the email after it arrives.
        </p>
      )}
      {state.status === "sent" && (
        <p className="note ok" role="status" style={{ margin: 0, padding: "12px 14px", borderRadius: "14px", background: "var(--okbg)", color: "var(--ok)", fontSize: "14px" }}>
          {installedApp
            ? "Sign-in email sent! Type the code from the email below. The email's link opens in Safari and signs in there, not in this app."
            : "Sign-in email sent! Open the link on this device, or type the code from the email below."}
        </p>
      )}
    </>
  );
}
