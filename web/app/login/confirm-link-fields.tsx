import { TAP } from "@/components/motion/variants";
import * as motion from "motion/react-client";

/**
 * What the email's link opens (`/auth/confirm` sends it to `/login?confirm=<token_hash>`): one button that finishes signing in on
 * this device. A plain form post, so it works before scripts load and in any in-app browser. The token is spent only when the
 * button is pressed, never when the link is opened, so a mail scanner that opens links first cannot spend it (SP-9).
 */
export function ConfirmLinkFields({ tokenHash }: { tokenHash: string }) {
  return (
    <form method="post" action="/auth/confirm" className="space-y-3" data-purpose="confirm-link-form">
      <input type="hidden" name="token_hash" value={tokenHash} />
      <input type="hidden" name="type" value="email" />
      <p className="text-[13.5px] text-slate-700 leading-relaxed">Press Sign in to finish signing in on this device.</p>
      <motion.button className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-linear-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white text-sm font-semibold shadow-md shadow-blue-600/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-all duration-150" type="submit" whileTap={TAP}>
        Sign in
        <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
      </motion.button>
    </form>
  );
}
