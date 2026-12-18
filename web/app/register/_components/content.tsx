import type { ReactNode } from "react";
import Link from "next/link";
import { AuthSplit } from "@/components/site/sheet/auth-split";

/** The register page in the redesign (SP-37): the gradient side with the line, the live form on the card. */
export function Content({ form }: { form: ReactNode }) {
  return (
    <AuthSplit
      title="Create your workspace."
      text="Tell us your trade and we set up your workspace: templates, task checklists and 12-month visit plans, all ready to use and fully editable."
      note="Next: your card, entered securely with Stripe. Then a sign-in link by email, and invitations for your team."
      cardTitle="Your details"
      cardText="Your details, trades, plan tier and team size."
      form={form}
      below={
        <p className="m-0">
          Have an account?{" "}
          <Link className="font-semibold text-ink underline-offset-4 hover:underline" href="/login">
            Sign in
          </Link>
        </p>
      }
    />
  );
}
