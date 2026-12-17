/**
 * First sign-in of an invited person: the invitation becomes a membership (members-page door 3). Shared by the email link
 * (`/auth/confirm`) and the email code (`verifySignInCodeAction`). A failure here must not undo the sign-in; the person
 * lands on "No workspace" and can sign in again.
 */
export async function acceptInvitationsAfterSignIn(acceptInvitations: () => Promise<number>): Promise<void> {
  try {
    await acceptInvitations();
  } catch (cause) {
    console.error(`Accepting invitations failed: ${cause instanceof Error ? cause.message : String(cause)}`);
  }
}
