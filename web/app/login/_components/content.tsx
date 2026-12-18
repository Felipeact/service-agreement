import type { ReactNode } from "react";
import Link from "next/link";
import { AuthSplit } from "@/components/site/sheet/auth-split";

/** The sign-in page in the redesign (SP-37): the gradient side with the line, the live form on the card. */
export function Content({ form }: { form: ReactNode }) {
  return (
    <AuthSplit
      title="From service list to signed agreement."
      text="Sign in with the email you use at work. We email you a link and a code."
      note="No password to remember."
      cardTitle="Welcome back"
      badge="Passwordless"
      cardText="We'll email you a secure, single-use link to sign in instantly."
      form={form}
      below={
        <>
          <p className="m-0">
            New to Service Pacts?{" "}
            <Link className="font-semibold text-ink underline-offset-4 hover:underline" href="/register">
              Create your workspace
            </Link>
          </p>
          <p className="m-0">
            Having trouble?{" "}
            <a className="underline hover:text-ink" href="mailto:support@servicepacts.com">
              Contact contractor support
            </a>
          </p>
        </>
      }
    />
  );
}
