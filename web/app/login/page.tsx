import type { Metadata } from "next";
import { Suspense } from "react";
import { Content } from "./_components/content";
import { ConfirmLinkFields } from "./confirm-link-fields";
import { LoginForm } from "./login-form";
import { readPendingEmail } from "./pending-email";

export const metadata: Metadata = {
  title: "Sign in",
};

/**
 * Reads `?confirm=` (the email's link, which shows only a Sign in button: see `/auth/confirm`), `?error=` and the address the last sign-in email went to at request time; the plain form is the prerendered fallback
 * (door 6). With a remembered address the code box shows straight away, so a reload does not lose it (SP-9). The key starts the
 * form afresh when the address changes or is forgotten.
 */
export async function LoginFormForRequest({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { error, confirm } = await searchParams;
  const pendingEmail = await readPendingEmail();
  if (typeof confirm === "string" && confirm) return <ConfirmLinkFields tokenHash={confirm} askedHere={pendingEmail !== null} />;
  return <LoginForm key={pendingEmail ?? ""} linkInvalid={error === "link_invalid"} pendingEmail={pendingEmail} />;
}

/** The sign-in page from the owner's mockup (docs/service_pacts_sign_in_animated_split_1); the form is the live one. */
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Content
      form={
        <Suspense fallback={<LoginForm linkInvalid={false} />}>
          <LoginFormForRequest searchParams={searchParams} />
        </Suspense>
      }
    />
  );
}
