"use server";

import { redirect } from "next/navigation";
import { getContainer } from "@/composition";
import { acceptInvitationsAfterSignIn } from "./accept-invitations";
import { forgetPendingEmail, rememberPendingEmail } from "./pending-email";
import type { CodeState, LoginState } from "./state";

const HOME_PATH = "/pipeline";

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function requestSignInLinkAction(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const email = field(formData, "email");
  const { requestSignInLink } = await getContainer();
  const result = await requestSignInLink(email);
  if (!result.ok) return { status: result.code, email };
  await rememberPendingEmail(result.email);
  return { status: "sent", email: result.email };
}

/** "Use a different email": forgets the address the last email went to and shows the empty email form again. */
export async function chooseAnotherEmailAction(): Promise<void> {
  await forgetPendingEmail();
  redirect("/login");
}

/**
 * Signs in with the code from the sign-in email, in this browser. A phone often opens the email's link in another browser
 * (the mail app's own, or Safari instead of the installed Field Reports app), which signs in there and leaves this one on the
 * email form (SP-9); the code keeps the session where the person asked for it. Home is `/pipeline`, which sends a technician
 * on to their reports, the same as the link.
 */
export async function verifySignInCodeAction(_previous: CodeState, formData: FormData): Promise<CodeState> {
  const { verifySignInCode, acceptInvitations } = await getContainer();
  const result = await verifySignInCode(field(formData, "email"), field(formData, "code"));
  if (!result.ok) return { status: result.code };
  await forgetPendingEmail();
  await acceptInvitationsAfterSignIn(acceptInvitations);
  redirect(HOME_PATH);
}

/**
 * The Sign in button on the email link's page (`/login?confirm=...`). It signs in exactly the way the code does, in a server
 * action that then redirects home: on the owner's phone the code signed in and stayed signed in while the link's plain form post to
 * `/auth/confirm` came back to sign in (SP-43). A link that cannot be verified returns to `/login` with the expired notice.
 */
export async function confirmSignInLinkAction(formData: FormData): Promise<void> {
  const tokenHash = field(formData, "token_hash");
  const { verifyEmailLink, acceptInvitations } = await getContainer();
  const result = tokenHash && field(formData, "type") === "email" ? await verifyEmailLink(tokenHash) : { ok: false as const };
  if (!result.ok) redirect("/login?error=link_invalid");
  await forgetPendingEmail();
  await acceptInvitationsAfterSignIn(acceptInvitations);
  redirect(HOME_PATH);
}
