import { NextResponse, type NextRequest } from "next/server";
import { getContainer } from "@/composition";
import { publicOrigin } from "@/lib/public-origin";
import { acceptInvitationsAfterSignIn } from "@/app/login/accept-invitations";
import { forgetPendingEmail } from "@/app/login/pending-email";

/** The only `type` the sign-in email links carry. */
const EMAIL_TYPE = "email";

function target(request: NextRequest): URL {
  // Never redirect to the container's own address behind a proxy.
  return new URL(publicOrigin(request.nextUrl, request.headers, process.env.APP_BASE_URL));
}

function linkInvalid(request: NextRequest, status: 303 | 307): NextResponse {
  const next = target(request);
  next.pathname = "/login";
  next.searchParams.set("error", "link_invalid");
  return NextResponse.redirect(next, status);
}

/**
 * The sign-in email links here with `token_hash` and `type=email` (door 3). Opening the link does not sign in: mail security
 * scanners and link previews open every link in an email before the person does, and verifying on that visit spent the
 * one-time token, and with it the code in the same email, so the person's own tap landed on "link expired" and the email form
 * again (SP-9). The link instead shows a "Sign in" button on `/login?confirm=...`, which posts here; a scanner does not press it.
 */
export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  if (!tokenHash || type !== EMAIL_TYPE) return linkInvalid(request, 307);

  const next = target(request);
  next.pathname = "/login";
  next.searchParams.set("confirm", tokenHash);
  return NextResponse.redirect(next, 307);
}

/** The "Sign in" button on `/login?confirm=...`: verifies the token, accepts invitations, and goes home. Never echoes the token. */
export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const tokenHash = form?.get("token_hash");
  const type = form?.get("type");

  if (typeof tokenHash === "string" && tokenHash && type === EMAIL_TYPE) {
    const { verifyEmailLink, acceptInvitations } = await getContainer();
    const result = await verifyEmailLink(tokenHash);
    if (result.ok) {
      await forgetPendingEmail();
      await acceptInvitationsAfterSignIn(acceptInvitations);
      const next = target(request);
      next.pathname = "/pipeline";
      // 303: the browser follows a form post with a GET.
      return NextResponse.redirect(next, 303);
    }
  }
  return linkInvalid(request, 303);
}
