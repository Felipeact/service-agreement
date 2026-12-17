"use client";

import * as motion from "motion/react-client";
import type { FormEvent } from "react";
import type { UseFormRegister } from "react-hook-form";
import { TAP } from "@/components/motion/variants";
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
  return (
    <>
    <form action={action} onSubmit={onSubmit} noValidate className="mt-4 space-y-3" data-purpose="sign-in-code-form">
      <input type="hidden" name="email" value={email} />
      <div>
        <label className="block text-[13px] font-semibold text-slate-800 mb-1.5" htmlFor="sign-in-code">Or type the code from the email</label>
        <p className="text-[12px] text-slate-600 mb-2" id="sign-in-code-help">Use this if the link opens in another browser or app.</p>
        <input autoComplete="one-time-code" inputMode="numeric" className="w-full h-11 px-3.5 bg-white border border-slate-300 rounded-xl text-base tracking-[0.3em] text-slate-900 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-600/25 focus:border-blue-600 transition shadow-xs font-medium" id="sign-in-code" {...(register ? register("code") : { name: "code" })} aria-describedby="sign-in-code-help" aria-invalid={notice ? true : undefined} placeholder="123456" type="text" maxLength={14} />
      </div>
      {notice && (
        <p className="text-[13px] text-amber-900 bg-amber-50/90 border border-amber-200/90 rounded-xl p-3" role="alert" data-purpose="code-alert">{notice}</p>
      )}
      <motion.button disabled={pending} className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-semibold hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-all duration-150" type="submit" whileTap={TAP}>
        {pending ? "Signing in..." : "Sign in with code"}
      </motion.button>
    </form>
    {chooseAnotherEmail && (
      <form action={chooseAnotherEmail} className="mt-2 text-center" data-purpose="choose-another-email">
        <button className="min-h-11 px-3 text-[13px] font-medium text-slate-600 underline hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600" type="submit">
          Not {email}? Use a different email
        </button>
      </form>
    )}
    </>
  );
}
