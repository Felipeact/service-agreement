import "server-only";
import { cookies } from "next/headers";
import { isEmailAddress } from "@/domain/email";

/**
 * The address the last sign-in email went to, kept for as long as Supabase keeps its code valid (one hour by default). With it,
 * `/login` shows the code box again after the page reloads, which phones do when a person switches to the mail app and back
 * (an installed web app on iPhone almost always does). Without it the page fell back to the email form and the person asked
 * for another email, which voided the code they had (SP-9). The cookie holds only the address the person typed, is readable by
 * the server alone, and is cleared once the code signs in or the person picks another address.
 */
export const PENDING_EMAIL_COOKIE = "sp-signin-email";
const PENDING_EMAIL_SECONDS = 60 * 60;

/** The remembered address, or null when there is none or it is not an address. */
export async function readPendingEmail(): Promise<string | null> {
  const value = (await cookies()).get(PENDING_EMAIL_COOKIE)?.value ?? "";
  return isEmailAddress(value) ? value : null;
}

export async function rememberPendingEmail(email: string): Promise<void> {
  (await cookies()).set(PENDING_EMAIL_COOKIE, email, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: PENDING_EMAIL_SECONDS,
  });
}

export async function forgetPendingEmail(): Promise<void> {
  (await cookies()).delete(PENDING_EMAIL_COOKIE);
}
