import { confirmSignInLinkAction } from "./actions";

/**
 * What the email's link opens (`/auth/confirm` sends it to `/login?confirm=<token_hash>`): one button that finishes signing in on
 * this device. A server action form, the same way the code signs in (SP-43); it still posts without scripts, in any in-app browser. The token is spent only when the
 * button is pressed, never when the link is opened, so a mail scanner that opens links first cannot spend it (SP-9).
 *
 * `askedHere` is false when this browser did not ask for the email (it holds no remembered address): a mail app that opens links in
 * its own browser (Gmail, Outlook), or on iPhone the installed Field Reports app: it keeps its own sign-in apart from Safari, and the link always opens in Safari or the mail
 * app's browser. Pressing Sign in here would sign in this browser only and spend the code in the same email, so the app was left on
 * sign in with a dead code: a loop (SP-43). The page says so first, and the button says which browser it signs in.
 */
export function ConfirmLinkFields({ tokenHash, askedHere = true }: { tokenHash: string; askedHere?: boolean }) {
  return (
    <form action={confirmSignInLinkAction} data-purpose="confirm-link-form" style={{ display: "grid", gap: "16px" }}>
      <input type="hidden" name="token_hash" value={tokenHash} />
      <input type="hidden" name="type" value="email" />
      {askedHere ? (
        <p className="muted" style={{ margin: 0 }}>Press Sign in to finish signing in on this device.</p>
      ) : (
        <div role="note" data-purpose="other-browser-note" style={{ display: "grid", gap: "8px", padding: "12px 14px", borderRadius: "14px", background: "var(--warnbg)", color: "var(--warn)", fontSize: "14px" }}>
          <b style={{ fontWeight: 600 }}>Asked in another browser or in the app?</b>
          <span>This link opened in a different browser from the one that asked for it (a mail app often opens links in its own browser). Go back to where you asked and type the 6-digit code from the email there. Signing in here signs in this browser only, and the code then stops working.</span>
        </div>
      )}
      <button className="btn dark" type="submit">
        {askedHere ? "Sign in" : "Sign in in this browser"}
      </button>
    </form>
  );
}
