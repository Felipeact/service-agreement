import type { AuthGateway, EmailCodeResult } from "@/application/ports";
import { isEmailAddress } from "@/domain/email";
import { isSignInCode, normalizeSignInCode } from "@/domain/sign-in-code";

export type SignInLinkResult =
  | { ok: true; email: string }
  | { ok: false; code: "invalid_email" | "rate_limited" | "unavailable" };

export function makeRequestSignInLink(auth: AuthGateway) {
  return async function requestSignInLink(input: string): Promise<SignInLinkResult> {
    const email = input.trim().toLowerCase();
    if (!isEmailAddress(email)) return { ok: false, code: "invalid_email" };

    const result = await auth.requestMagicLink(email);
    return result.ok ? { ok: true, email } : result;
  };
}

/**
 * Signs in with the code from the email, for the address the code was sent to. Spaces and dashes a mail app may add are
 * ignored; anything else that is not a code is refused without calling Supabase.
 */
export function makeVerifySignInCode(auth: AuthGateway) {
  return async function verifySignInCode(emailInput: string, codeInput: string): Promise<EmailCodeResult> {
    const email = emailInput.trim().toLowerCase();
    const code = normalizeSignInCode(codeInput);
    if (!isEmailAddress(email) || !isSignInCode(code)) return { ok: false, code: "invalid_code" };
    return auth.verifyEmailCode(email, code);
  };
}
