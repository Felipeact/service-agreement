
/**
 * What the email's link opens (`/auth/confirm` sends it to `/login?confirm=<token_hash>`): one button that finishes signing in on
 * this device. A plain form post, so it works before scripts load and in any in-app browser. The token is spent only when the
 * button is pressed, never when the link is opened, so a mail scanner that opens links first cannot spend it (SP-9).
 */
export function ConfirmLinkFields({ tokenHash }: { tokenHash: string }) {
  return (
    <form method="post" action="/auth/confirm" data-purpose="confirm-link-form" style={{ display: "grid", gap: "16px" }}>
      <input type="hidden" name="token_hash" value={tokenHash} />
      <input type="hidden" name="type" value="email" />
      <p className="muted" style={{ margin: 0 }}>Press Sign in to finish signing in on this device.</p>
      <button className="btn dark" type="submit">
        Sign in
      </button>
    </form>
  );
}
